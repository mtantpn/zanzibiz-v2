-- 045: let listing pages record views.
-- increment_view_count ran with the caller's rights, so RLS on listings and
-- listing_analytics blocked every visitor (403) and no view was ever counted.
-- It now runs as owner, but only ever adds 1 view to an active listing.
CREATE OR REPLACE FUNCTION public.increment_view_count(listing_uuid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM listings
    WHERE id = listing_uuid
      AND status IN ('active', 'boosted', 'featured')
  ) THEN
    RETURN;
  END IF;

  UPDATE listings
  SET view_count = COALESCE(view_count, 0) + 1
  WHERE id = listing_uuid;

  INSERT INTO listing_analytics (listing_id, date, views)
  VALUES (listing_uuid, CURRENT_DATE, 1)
  ON CONFLICT (listing_id, date)
  DO UPDATE SET views = listing_analytics.views + 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.increment_view_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_view_count(uuid) TO anon, authenticated;

-- A view is not an edit: keep listings.updated_at (sitemap lastmod, "recently
-- updated" ordering) unchanged when only view_count changes.
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'listings'
     AND (to_jsonb(NEW) - 'view_count' - 'updated_at') = (to_jsonb(OLD) - 'view_count' - 'updated_at') THEN
    RETURN NEW;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;
