-- 050 URGENT: close the hole that lets anyone edit or delete business profiles
-- through the unused view public.public_business_profiles.
-- Safe: no page or function uses this view. Nothing is deleted.
ALTER VIEW public.public_business_profiles SET (security_invoker = true);
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.public_business_profiles FROM PUBLIC, anon, authenticated;

-- Check: both columns must say false
SELECT has_table_privilege('anon','public.public_business_profiles','update') AS anon_can_update,
       has_table_privilege('anon','public.public_business_profiles','delete') AS anon_can_delete;
