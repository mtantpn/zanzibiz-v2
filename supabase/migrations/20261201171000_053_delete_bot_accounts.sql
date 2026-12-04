-- 053: delete the bot accounts (1 Dec 2026 review).
-- A bot account here = random-letter name (e.g. "Uzuxmgho", "PGAA7fy3wl"),
-- signed up before 1 Dec, never came back, no listing, no favourite, no
-- review, no token purchase, not an admin, not @zanzibiz.com.
-- Real-looking inactive accounts are NOT touched (16 of them, listed in
-- bot-accounts-review.md). Deleting cascades to their empty business
-- profiles. This cannot be undone, so step 1 keeps a copy of who was removed.

-- 0. Preview: how many will go (expect about 339).
WITH c AS (
  SELECT u.id, coalesce(u.raw_user_meta_data->>'full_name','') AS n, u.created_at
  FROM auth.users u LEFT JOIN public.profiles pr ON pr.id = u.id
  WHERE coalesce(pr.user_type::text,'user') <> 'admin'
    AND u.email NOT ILIKE '%@zanzibiz.com'
    AND u.created_at < '2026-12-01'
    AND (u.last_sign_in_at IS NULL OR u.last_sign_in_at - u.created_at < interval '2 minutes')
    AND NOT EXISTS (SELECT 1 FROM public.business_profiles b JOIN public.listings l ON l.business_id = b.id WHERE b.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.favorites f WHERE f.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.reviews r WHERE r.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.business_profiles b JOIN public.token_topups t ON t.business_id = b.id WHERE b.user_id = u.id)
)
SELECT count(*) AS will_delete FROM c
WHERE (n ~ '^[A-Za-z0-9]{10}$' AND n !~ '^[A-Z]?[a-z]+$')
   OR (n ~ '^[A-Z][a-z]{4,9}$' AND created_at BETWEEN '2026-09-29' AND '2026-10-12');

-- 1. Keep a private record of what is removed (no access for site users).
CREATE TABLE IF NOT EXISTS public.removed_bot_accounts (
  user_id uuid, email text, full_name text, created_at timestamptz, removed_at timestamptz DEFAULT now()
);
ALTER TABLE public.removed_bot_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.removed_bot_accounts FROM PUBLIC, anon, authenticated;

-- 2. Copy, then delete.
WITH c AS (
  SELECT u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name','') AS n, u.created_at
  FROM auth.users u LEFT JOIN public.profiles pr ON pr.id = u.id
  WHERE coalesce(pr.user_type::text,'user') <> 'admin'
    AND u.email NOT ILIKE '%@zanzibiz.com'
    AND u.created_at < '2026-12-01'
    AND (u.last_sign_in_at IS NULL OR u.last_sign_in_at - u.created_at < interval '2 minutes')
    AND NOT EXISTS (SELECT 1 FROM public.business_profiles b JOIN public.listings l ON l.business_id = b.id WHERE b.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.favorites f WHERE f.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.reviews r WHERE r.user_id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.business_profiles b JOIN public.token_topups t ON t.business_id = b.id WHERE b.user_id = u.id)
), bots AS (
  SELECT * FROM c
  WHERE (n ~ '^[A-Za-z0-9]{10}$' AND n !~ '^[A-Z]?[a-z]+$')
     OR (n ~ '^[A-Z][a-z]{4,9}$' AND created_at BETWEEN '2026-09-29' AND '2026-10-12')
), saved AS (
  INSERT INTO public.removed_bot_accounts (user_id, email, full_name, created_at)
  SELECT id, email, n, created_at FROM bots
  RETURNING user_id
)
DELETE FROM auth.users WHERE id IN (SELECT user_id FROM saved);

-- 3. Check: accounts left, and how many were removed.
SELECT (SELECT count(*) FROM auth.users) AS accounts_left,
       (SELECT count(*) FROM public.removed_bot_accounts) AS removed;
