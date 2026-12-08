-- 047: stop business owners giving themselves paid or trusted status.
-- Before this, a signed-in business owner could, straight from the browser:
--   * set their own token_balance (free tokens), or the purchase/spend totals
--   * set verified = true (the Verified badge)
--   * set a listing to 'boosted'/'featured', or its expiry dates, without paying
--   * reset view_count / contact_count
-- These fields may now only change through the database's own functions
-- (boost_listing, payment crediting, admin tools) or by an admin.
-- Normal edits (name, description, photos, contact details...) are unaffected.

CREATE OR REPLACE FUNCTION public.zb_is_direct_client_call()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public, pg_temp
AS $$
  -- true when the browser (anon/authenticated) is writing directly,
  -- false inside SECURITY DEFINER functions and for the service role
  SELECT current_user IN ('anon', 'authenticated')
     AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND user_type = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.zb_guard_business_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.zb_is_direct_client_call() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.token_balance := 0;
    NEW.total_tokens_purchased := 0;
    NEW.total_tokens_spent := 0;
    NEW.verified := false;
  ELSE
    NEW.token_balance := OLD.token_balance;
    NEW.total_tokens_purchased := OLD.total_tokens_purchased;
    NEW.total_tokens_spent := OLD.total_tokens_spent;
    NEW.verified := OLD.verified;
    NEW.user_id := OLD.user_id;
    NEW.business_identifier := OLD.business_identifier;
    NEW.client_id := OLD.client_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zb_guard_business_profile ON public.business_profiles;
CREATE TRIGGER zb_guard_business_profile
  BEFORE INSERT OR UPDATE ON public.business_profiles
  FOR EACH ROW EXECUTE FUNCTION public.zb_guard_business_profile();

CREATE OR REPLACE FUNCTION public.zb_guard_listing()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.zb_is_direct_client_call() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IN ('boosted', 'featured') THEN
      NEW.status := 'active';
    END IF;
    NEW.boost_expires_at := NULL;
    NEW.featured_expires_at := NULL;
    NEW.view_count := 0;
    NEW.contact_count := 0;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status
       AND (NEW.status IN ('boosted', 'featured') OR OLD.status IN ('boosted', 'featured')) THEN
      NEW.status := OLD.status;
    END IF;
    NEW.boost_expires_at := OLD.boost_expires_at;
    NEW.featured_expires_at := OLD.featured_expires_at;
    NEW.view_count := OLD.view_count;
    NEW.contact_count := OLD.contact_count;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zb_guard_listing ON public.listings;
CREATE TRIGGER zb_guard_listing
  BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.zb_guard_listing();
