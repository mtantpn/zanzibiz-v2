-- 054: ZanziStory stats for the admin dashboard.
--
-- 1. zanzistory_events: what readers do on /zanzistory pages. Written by
--    lib/zs-track.js on zanzibiz.com only. Same privacy rules as page_views:
--    a random per-tab id, no cookies, no IP address, no user id.
--    Anyone may add a row (the checks keep rows small and on-topic);
--    nobody can read rows directly.
-- 2. admin_zanzistory_summary(p_days): admin-only numbers for the
--    ZanziStory tab of the admin dashboard.
-- Safe to run more than once.

-- ---------------------------------------------------------------- 1. table
CREATE TABLE IF NOT EXISTS public.zanzistory_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at  timestamptz NOT NULL DEFAULT now(),
  session_id  text NOT NULL CHECK (length(session_id) BETWEEN 8 AND 64),
  path        text NOT NULL CHECK (length(path) <= 120 AND path LIKE '/zanzistory%'),
  event       text NOT NULL CHECK (event IN ('leave', 'read', 'follow', 'share', 'notify',
                                             'sponsor', 'character', 'zoom', 'transcript', 'place')),
  detail      text CHECK (length(detail) <= 120),
  seconds     integer CHECK (seconds BETWEEN 0 AND 7200),
  max_page    integer CHECK (max_page BETWEEN 0 AND 500),
  scroll_pct  smallint CHECK (scroll_pct BETWEEN 0 AND 100)
);

CREATE INDEX IF NOT EXISTS zanzistory_events_created_at_idx ON public.zanzistory_events (created_at);

ALTER TABLE public.zanzistory_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.zanzistory_events FROM anon, authenticated;
GRANT INSERT ON public.zanzistory_events TO anon, authenticated;

DROP POLICY IF EXISTS "Anyone can record ZanziStory events" ON public.zanzistory_events;
CREATE POLICY "Anyone can record ZanziStory events" ON public.zanzistory_events
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- ---------------------------------------------------------- 2. admin stats
CREATE OR REPLACE FUNCTION public.admin_zanzistory_summary(p_days integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  since timestamptz := date_trunc('day', now()) - make_interval(days => LEAST(GREATEST(p_days, 1), 400) - 1);
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only admins can view ZanziStory stats';
  END IF;

  RETURN (
    WITH pv AS (   -- ZanziStory page loads, paths tidied (/zanzistory/ep-1.html -> /zanzistory/ep-1)
      SELECT session_id, created_at, referrer,
             regexp_replace(page_url, '(\.html)?/?$', '') AS path
      FROM page_views
      WHERE created_at >= since AND page_url LIKE '/zanzistory%'
    ),
    ev AS (
      SELECT * FROM zanzistory_events WHERE created_at >= since
    ),
    stay AS (      -- one row per visit to a page: the longest time and furthest page reported
      SELECT session_id, path, max(seconds) AS seconds, max(max_page) AS max_page, max(scroll_pct) AS scroll_pct
      FROM ev WHERE event = 'leave'
      GROUP BY session_id, path
    )
    SELECT jsonb_build_object(
      'first_recorded', (SELECT min(created_at) FROM zanzistory_events),
      'views',          (SELECT count(*) FROM pv),
      'visitors',       (SELECT count(DISTINCT session_id) FROM pv),
      'today_visitors', (SELECT count(DISTINCT session_id) FROM pv WHERE created_at >= date_trunc('day', now())),
      'online_now',     (SELECT count(DISTINCT session_id) FROM page_views
                         WHERE page_url LIKE '/zanzistory%' AND created_at >= now() - interval '5 minutes'),
      'share_of_site',  (SELECT CASE WHEN count(DISTINCT session_id) = 0 THEN 0
                           ELSE round(100.0 * (SELECT count(DISTINCT session_id) FROM pv) / count(DISTINCT session_id), 1) END
                         FROM page_views WHERE created_at >= since),
      'daily', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('day', d.day, 'views', COALESCE(v.views, 0),
                                            'visitors', COALESCE(v.visitors, 0)) ORDER BY d.day)
        FROM (SELECT g::date AS day FROM generate_series(since::date, now()::date, interval '1 day') g) d
        LEFT JOIN (SELECT created_at::date AS day, count(*) AS views, count(DISTINCT session_id) AS visitors
                   FROM pv GROUP BY 1) v ON v.day = d.day), '[]'::jsonb),
      'pages', COALESCE((
        SELECT jsonb_agg(t ORDER BY t.views DESC) FROM (
          SELECT p.path, count(*) AS views, count(DISTINCT p.session_id) AS visitors,
                 (SELECT round(avg(s.seconds)) FROM stay s WHERE s.path = p.path AND s.seconds > 0) AS avg_seconds,
                 (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY s.seconds)
                    FROM stay s WHERE s.path = p.path AND s.seconds > 0) AS median_seconds,
                 (SELECT round(avg(s.scroll_pct)) FROM stay s WHERE s.path = p.path) AS avg_scroll
          FROM pv p GROUP BY p.path) t), '[]'::jsonb),
      'reach', COALESCE((  -- issue pages: how many visits got as far as each page
        SELECT jsonb_agg(jsonb_build_object('path', r.path, 'page', r.max_page, 'visits', r.n) ORDER BY r.path, r.max_page)
        FROM (SELECT path, max_page, count(*) AS n FROM stay
              WHERE path LIKE '/zanzistory/ep-%' AND max_page > 0 GROUP BY 1, 2) r), '[]'::jsonb),
      'issue_pages', COALESCE((  -- number of pages in each issue, as reported by the reader
        SELECT jsonb_object_agg(path, n) FROM (
          SELECT path, max(detail::int) AS n FROM ev
          WHERE event = 'leave' AND path LIKE '/zanzistory/ep-%' AND detail ~ '^[0-9]{1,3}$' GROUP BY path) t), '{}'::jsonb),
      'clicks', COALESCE((
        SELECT jsonb_agg(t ORDER BY t.clicks DESC) FROM (
          SELECT event, count(*) AS clicks, count(DISTINCT session_id) AS people
          FROM ev WHERE event <> 'leave' GROUP BY event) t), '[]'::jsonb),
      'characters', COALESCE((
        SELECT jsonb_agg(t ORDER BY t.opens DESC) FROM (
          SELECT detail AS name, count(*) AS opens FROM ev
          WHERE event = 'character' AND detail IS NOT NULL GROUP BY detail ORDER BY count(*) DESC LIMIT 20) t), '[]'::jsonb),
      'zoomed_pages', COALESCE((
        SELECT jsonb_agg(t ORDER BY t.zooms DESC) FROM (
          SELECT path || ' p' || detail AS page, count(*) AS zooms FROM ev
          WHERE event = 'zoom' AND detail IS NOT NULL GROUP BY path, detail ORDER BY count(*) DESC LIMIT 10) t), '[]'::jsonb),
      'sources', COALESCE((
        SELECT jsonb_agg(t) FROM (
          SELECT COALESCE(NULLIF(referrer, ''), 'Direct') AS source, count(DISTINCT session_id) AS visits
          FROM pv GROUP BY 1 ORDER BY 2 DESC LIMIT 8) t), '[]'::jsonb)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_zanzistory_summary(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_zanzistory_summary(integer) TO authenticated;
