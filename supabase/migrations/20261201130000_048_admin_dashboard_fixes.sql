-- 048: make the admin dashboard work again and give it real numbers.
--
-- 1. Admin buttons (change type, ban, unban, delete listing, grant tokens)
--    failed with "permission denied": migration 037 revoked EXECUTE from
--    every role. Each function checks that the caller is an admin, so signed-in
--    users may call them again. grant_tokens_to_business had no admin check
--    and wrote to a column that does not exist, so it is rewritten first.
-- 2. WhatsApp / call taps were never counted: increment_contact_count ran with
--    the visitor's rights and RLS blocked it. Now SECURITY DEFINER, like 045.
-- 3. Insights and revenue functions read columns/tables that do not exist or
--    are unused. Rewritten against page_views and token_topups (TZS).
-- 4. New admin-only traffic summary built straight from page_views, so no
--    scheduled job is needed.
-- admin_create_user stays revoked: it cannot create a sign-in account. The
-- dashboard now creates users through normal sign-up plus a set-password email.

-- ---------------------------------------------------------------- 1. grants
DROP FUNCTION IF EXISTS public.grant_tokens_to_business(uuid, integer, text) CASCADE;
CREATE FUNCTION public.grant_tokens_to_business(
  target_business_id uuid, token_amount integer, grant_reason text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  new_balance integer;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can grant tokens';
  END IF;
  IF token_amount IS NULL OR token_amount < 1 OR token_amount > 10000 THEN
    RAISE EXCEPTION 'Token amount must be between 1 and 10000';
  END IF;

  UPDATE business_profiles
  SET token_balance = COALESCE(token_balance, 0) + token_amount
  WHERE id = target_business_id
  RETURNING token_balance INTO new_balance;

  IF new_balance IS NULL THEN
    RAISE EXCEPTION 'Business not found';
  END IF;

  INSERT INTO token_ledger (business_id, topup_reference, delta_tokens, reason)
  VALUES (target_business_id, 'admin-grant-' || gen_random_uuid()::text, token_amount,
          'admin_grant: ' || COALESCE(NULLIF(trim(grant_reason), ''), 'no reason given'));

  RETURN new_balance;
END;
$function$;

REVOKE ALL ON FUNCTION public.grant_tokens_to_business(uuid, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.change_user_type(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ban_user(uuid, text, boolean, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unban_user(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_listing(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.grant_tokens_to_business(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.change_user_type(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ban_user(uuid, text, boolean, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unban_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_listing(uuid, text) TO authenticated;

-- ------------------------------------------------------- 2. contact taps
CREATE OR REPLACE FUNCTION public.increment_contact_count(listing_uuid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM listings
    WHERE id = listing_uuid AND status IN ('active', 'boosted', 'featured')
  ) THEN
    RETURN;
  END IF;

  UPDATE listings
  SET contact_count = COALESCE(contact_count, 0) + 1
  WHERE id = listing_uuid;

  INSERT INTO listing_analytics (listing_id, date, contacts)
  VALUES (listing_uuid, CURRENT_DATE, 1)
  ON CONFLICT (listing_id, date)
  DO UPDATE SET contacts = COALESCE(listing_analytics.contacts, 0) + 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.increment_contact_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_contact_count(uuid) TO anon, authenticated;

-- A view or a contact tap is not an edit: keep listings.updated_at unchanged.
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'listings'
     AND (to_jsonb(NEW) - 'view_count' - 'contact_count' - 'updated_at')
       = (to_jsonb(OLD) - 'view_count' - 'contact_count' - 'updated_at') THEN
    RETURN NEW;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

-- --------------------------------------------- 3. insights and revenue
CREATE OR REPLACE FUNCTION public.get_platform_insights()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can view platform insights';
  END IF;

  RETURN jsonb_build_object(
    'users', jsonb_build_object(
      'total', (SELECT count(*) FROM profiles),
      'banned', (SELECT count(*) FROM profiles WHERE is_banned)),
    'businesses', jsonb_build_object(
      'total', (SELECT count(*) FROM business_profiles),
      'verified', (SELECT count(*) FROM business_profiles WHERE verified)),
    'listings', jsonb_build_object(
      'total', (SELECT count(*) FROM listings),
      'live', (SELECT count(*) FROM listings WHERE status IN ('active','boosted','featured')),
      'boosted', (SELECT count(*) FROM listings WHERE status = 'boosted'),
      'hidden', (SELECT count(*) FROM listings WHERE status IN ('inactive','pending'))),
    'engagement', jsonb_build_object(
      'listing_views', (SELECT COALESCE(sum(view_count), 0) FROM listings),
      'contact_taps', (SELECT COALESCE(sum(contact_count), 0) FROM listings),
      'favorites', (SELECT count(*) FROM favorites),
      'page_views_30d', (SELECT count(*) FROM page_views WHERE created_at >= now() - interval '30 days'))
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_revenue_analytics(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can view revenue analytics';
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'currency', 'TZS',
      'period_days', p_days,
      'paid_tzs', COALESCE(sum(amount_tzs) FILTER (WHERE credited), 0),
      'paid_count', count(*) FILTER (WHERE credited),
      'tokens_sold', COALESCE(sum(token_amount) FILTER (WHERE credited), 0),
      'pending_count', count(*) FILTER (WHERE NOT credited AND status IN ('CREATED','PENDING_PAYMENT','PROCESSING')),
      'avg_paid_tzs', COALESCE(round(avg(amount_tzs) FILTER (WHERE credited)), 0))
    FROM token_topups
    WHERE created_at >= now() - make_interval(days => p_days)
  );
END;
$function$;

-- ------------------------------------------------- 4. traffic summary
-- page_views is written by every public page (one row per page load, a
-- random per-tab session id, no cookies, no IP). Keep rows sane.
ALTER TABLE public.page_views
  DROP CONSTRAINT IF EXISTS page_views_sane_lengths;
ALTER TABLE public.page_views
  ADD CONSTRAINT page_views_sane_lengths CHECK (
    length(COALESCE(page_url, '')) <= 300
    AND length(COALESCE(referrer, '')) <= 300
    AND length(COALESCE(session_id, '')) <= 64
    AND length(COALESCE(user_agent, '')) <= 300);
CREATE INDEX IF NOT EXISTS page_views_created_at_idx ON public.page_views (created_at);

CREATE OR REPLACE FUNCTION public.admin_traffic_summary(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  since timestamptz := date_trunc('day', now()) - make_interval(days => GREATEST(p_days, 1) - 1);
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can view traffic';
  END IF;

  RETURN jsonb_build_object(
    'online_now', (SELECT count(DISTINCT session_id) FROM page_views
                   WHERE created_at >= now() - interval '5 minutes'),
    'today_views', (SELECT count(*) FROM page_views WHERE created_at >= date_trunc('day', now())),
    'today_visitors', (SELECT count(DISTINCT session_id) FROM page_views
                       WHERE created_at >= date_trunc('day', now())),
    'period_views', (SELECT count(*) FROM page_views WHERE created_at >= since),
    'period_visitors', (SELECT count(DISTINCT session_id) FROM page_views WHERE created_at >= since),
    'pages_per_visit', (SELECT CASE WHEN count(DISTINCT session_id) = 0 THEN 0
                         ELSE round(count(*)::numeric / count(DISTINCT session_id), 1) END
                        FROM page_views WHERE created_at >= since),
    'first_recorded', (SELECT min(created_at) FROM page_views),
    'daily', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('day', d.day, 'views', COALESCE(v.views, 0),
                                          'visitors', COALESCE(v.visitors, 0),
                                          'signups', COALESCE(s.signups, 0),
                                          'listings', COALESCE(l.listings, 0)) ORDER BY d.day)
      FROM (SELECT g::date AS day FROM generate_series(since::date, now()::date, interval '1 day') AS g) d
      LEFT JOIN (SELECT created_at::date AS day, count(*) AS views, count(DISTINCT session_id) AS visitors
                 FROM page_views WHERE created_at >= since GROUP BY 1) v ON v.day = d.day
      LEFT JOIN (SELECT created_at::date AS day, count(*) AS signups
                 FROM profiles WHERE created_at >= since GROUP BY 1) s ON s.day = d.day
      LEFT JOIN (SELECT created_at::date AS day, count(*) AS listings
                 FROM listings WHERE created_at >= since GROUP BY 1) l ON l.day = d.day), '[]'::jsonb),
    'top_pages', COALESCE((
      SELECT jsonb_agg(t) FROM (
        SELECT page_url AS page, count(*) AS views
        FROM page_views WHERE created_at >= since
        GROUP BY page_url ORDER BY count(*) DESC LIMIT 10) t), '[]'::jsonb),
    'top_sources', COALESCE((
      SELECT jsonb_agg(t) FROM (
        SELECT COALESCE(NULLIF(referrer, ''), 'Direct') AS source, count(DISTINCT session_id) AS visits
        FROM page_views WHERE created_at >= since
        GROUP BY 1 ORDER BY 2 DESC LIMIT 8) t), '[]'::jsonb)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_traffic_summary(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_traffic_summary(integer) TO authenticated;
