-- 046: only a listing's own business (or an admin) may add, replace or delete
-- its photos. Before this, any signed-in account could overwrite or delete
-- every business's listing photos. Public read access is unchanged.
-- Business uploads live in "<business_profiles.id>/..."; admin uploads sit at
-- the bucket root.
DROP POLICY IF EXISTS "Authenticated users can upload listing images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own listing images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own listing images" ON storage.objects;

CREATE POLICY "Owners or admins can upload listing images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images' AND (
      (storage.foldername(name))[1] IN (SELECT id::text FROM public.business_profiles WHERE user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND user_type = 'admin')
    )
  );

CREATE POLICY "Owners or admins can update listing images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'listing-images' AND (
      (storage.foldername(name))[1] IN (SELECT id::text FROM public.business_profiles WHERE user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND user_type = 'admin')
    )
  )
  WITH CHECK (
    bucket_id = 'listing-images' AND (
      (storage.foldername(name))[1] IN (SELECT id::text FROM public.business_profiles WHERE user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND user_type = 'admin')
    )
  );

CREATE POLICY "Owners or admins can delete listing images" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'listing-images' AND (
      (storage.foldername(name))[1] IN (SELECT id::text FROM public.business_profiles WHERE user_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND user_type = 'admin')
    )
  );
