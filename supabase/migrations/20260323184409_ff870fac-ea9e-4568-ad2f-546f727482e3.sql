-- Replace overly permissive vehicle-specs INSERT policy with owner-scoped one
DROP POLICY IF EXISTS "Auth users upload vehicle-specs" ON storage.objects;

CREATE POLICY "Users can upload their own vehicle specs"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'vehicle-specs'
  AND auth.uid() IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.vehicles v
    WHERE v.user_id = auth.uid()
    AND v.registration_number || '.json' = name
  )
);