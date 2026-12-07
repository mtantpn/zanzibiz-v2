-- 056: admins can delete user accounts from the admin dashboard (7 Dec 2026).
--
-- admin_delete_users(ids) deletes one or many accounts and everything that
-- hangs off them (profile, business, listings, reviews, favourites, bans),
-- the same way "Delete my account" (049) does. It refuses to delete:
--   * anything unless the caller is an admin,
--   * the caller's own account,
--   * any admin account (change the type to User first if ever needed).
-- Paid token top-ups are copied to payment_records first (tax records).
-- Every deletion is written to deleted_accounts_log (admins can read it).
-- At most 500 accounts per call. Each account is deleted on its own, so one
-- failure does not stop the rest; failures come back with the reason.

CREATE TABLE IF NOT EXISTS public.deleted_accounts_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  email text,
  full_name text,
  user_type text,
  created_at timestamptz,
  deleted_by uuid,
  deleted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.deleted_accounts_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read deleted accounts log" ON public.deleted_accounts_log;
CREATE POLICY "Admins read deleted accounts log" ON public.deleted_accounts_log
  FOR SELECT TO authenticated USING (public.is_admin());
REVOKE ALL ON public.deleted_accounts_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.deleted_accounts_log TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_delete_users(target_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  me uuid := auth.uid();
  t uuid;
  u record;
  deleted int := 0;
  failed jsonb := '[]'::jsonb;
BEGIN
  IF me IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can delete accounts';
  END IF;
  IF target_ids IS NULL OR cardinality(target_ids) = 0 THEN
    RETURN jsonb_build_object('deleted', 0, 'failed', failed);
  END IF;
  IF cardinality(target_ids) > 500 THEN
    RAISE EXCEPTION 'Delete at most 500 accounts at a time';
  END IF;

  FOREACH t IN ARRAY (SELECT array_agg(DISTINCT x) FROM unnest(target_ids) x) LOOP
    SELECT au.id, au.email, au.created_at,
           coalesce(p.full_name, au.raw_user_meta_data->>'full_name') AS full_name,
           coalesce(p.user_type::text, 'user') AS user_type
      INTO u
      FROM auth.users au LEFT JOIN public.profiles p ON p.id = au.id
     WHERE au.id = t;

    IF NOT FOUND THEN
      failed := failed || jsonb_build_object('id', t, 'reason', 'Account not found');
      CONTINUE;
    END IF;
    IF t = me THEN
      failed := failed || jsonb_build_object('id', t, 'email', u.email, 'reason', 'You cannot delete your own account');
      CONTINUE;
    END IF;
    IF u.user_type = 'admin' THEN
      failed := failed || jsonb_build_object('id', t, 'email', u.email, 'reason', 'Admin accounts cannot be deleted');
      CONTINUE;
    END IF;

    BEGIN
      INSERT INTO payment_records (id, business_name, package_name, token_amount, amount_tzs,
        currency, topup_reference, clickpesa_order_reference, clickpesa_transaction_id,
        payer_phone, payment_channel, paid_at, created_at)
      SELECT tp.id, COALESCE(tp.business_name_snapshot, b.business_name), tp.package_name, tp.token_amount,
             tp.amount_tzs, tp.currency, tp.topup_reference, tp.clickpesa_order_reference,
             tp.clickpesa_transaction_id, tp.payer_phone, tp.payment_channel, tp.credited_at, tp.created_at
        FROM token_topups tp
        JOIN business_profiles b ON b.id = tp.business_id
       WHERE b.user_id = t AND tp.credited
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO deleted_accounts_log (user_id, email, full_name, user_type, created_at, deleted_by)
      VALUES (t, u.email, u.full_name, u.user_type, u.created_at, me);

      DELETE FROM auth.users WHERE id = t;
      deleted := deleted + 1;
    EXCEPTION WHEN OTHERS THEN
      failed := failed || jsonb_build_object('id', t, 'email', u.email, 'reason', SQLERRM);
    END;
  END LOOP;

  RETURN jsonb_build_object('deleted', deleted, 'failed', failed);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_delete_users(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_users(uuid[]) TO authenticated;
