-- 049: "Report this listing" and "Delete my account".
--
-- 1. listing_reports: anyone can report a listing (wrong details, closed,
--    copied photos, scam, not allowed). Only admins can read or resolve.
-- 2. payment_records: keeps paid top-up records when a business deletes its
--    account (tax records must be kept). No link to the deleted account.
-- 3. delete_my_account(): a signed-in person deletes their own account and
--    everything linked to it (profile, business, listings, reviews,
--    favourites). Admin accounts cannot delete themselves this way.
-- 4. A daily clean-up job for the retention periods in the privacy policy.

-- ------------------------------------------------------------ 1. reports
CREATE TABLE IF NOT EXISTS public.listing_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN
    ('wrong_details','closed','not_my_business','copyright','scam','not_allowed','other')),
  details text CHECK (length(details) <= 2000),
  reporter_email text CHECK (length(reporter_email) <= 200),
  reporter_id uuid DEFAULT auth.uid(),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS listing_reports_open_idx ON public.listing_reports (status, created_at DESC);

ALTER TABLE public.listing_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can report a listing" ON public.listing_reports;
CREATE POLICY "Anyone can report a listing" ON public.listing_reports
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'open' AND resolved_at IS NULL
              AND (reporter_id IS NULL OR reporter_id = auth.uid()));

DROP POLICY IF EXISTS "Admins read reports" ON public.listing_reports;
CREATE POLICY "Admins read reports" ON public.listing_reports
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins resolve reports" ON public.listing_reports;
CREATE POLICY "Admins resolve reports" ON public.listing_reports
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete reports" ON public.listing_reports;
CREATE POLICY "Admins delete reports" ON public.listing_reports
  FOR DELETE TO authenticated USING (public.is_admin());

GRANT INSERT ON public.listing_reports TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.listing_reports TO authenticated;

-- ---------------------------------------------------- 2. payment records
CREATE TABLE IF NOT EXISTS public.payment_records (
  id uuid PRIMARY KEY,
  business_name text,
  package_name text,
  token_amount integer,
  amount_tzs numeric,
  currency text,
  topup_reference text,
  clickpesa_order_reference text,
  clickpesa_transaction_id text,
  payer_phone text,
  payment_channel text,
  paid_at timestamptz,
  created_at timestamptz,
  account_deleted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins read payment records" ON public.payment_records;
CREATE POLICY "Admins read payment records" ON public.payment_records
  FOR SELECT TO authenticated USING (public.is_admin());
REVOKE ALL ON public.payment_records FROM anon;
GRANT SELECT ON public.payment_records TO authenticated;

-- ------------------------------------------------- 3. delete my account
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  IF public.is_admin() THEN
    RAISE EXCEPTION 'Admin accounts cannot be deleted from Settings';
  END IF;

  INSERT INTO payment_records (id, business_name, package_name, token_amount, amount_tzs,
    currency, topup_reference, clickpesa_order_reference, clickpesa_transaction_id,
    payer_phone, payment_channel, paid_at, created_at)
  SELECT t.id, COALESCE(t.business_name_snapshot, b.business_name), t.package_name, t.token_amount,
         t.amount_tzs, t.currency, t.topup_reference, t.clickpesa_order_reference,
         t.clickpesa_transaction_id, t.payer_phone, t.payment_channel, t.credited_at, t.created_at
  FROM token_topups t
  JOIN business_profiles b ON b.id = t.business_id
  WHERE b.user_id = me AND t.credited
  ON CONFLICT (id) DO NOTHING;

  -- profiles, business_profiles, listings, reviews, favourites, messages
  -- and bans all cascade from auth.users.
  DELETE FROM auth.users WHERE id = me;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- ------------------------------------------ 4. automatic clean-up (daily)
-- The privacy policy promises these retention limits.
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'zb-retention-cleanup';
SELECT cron.schedule('zb-retention-cleanup', '15 2 * * *', $job$
  DELETE FROM public.page_views WHERE created_at < now() - interval '13 months';
  DELETE FROM public.listing_reports WHERE status = 'resolved' AND resolved_at < now() - interval '2 years';
  DELETE FROM public.payment_records WHERE account_deleted_at < now() - interval '5 years';
$job$);
