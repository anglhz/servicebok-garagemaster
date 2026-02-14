-- Make vehicle-specs bucket private
UPDATE storage.buckets SET public = false WHERE id = 'vehicle-specs';

-- Drop existing public read policy
DROP POLICY IF EXISTS "Public read vehicle-specs" ON storage.objects;

-- Add owner-restricted read policy
CREATE POLICY "Users can read their own vehicle specs"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'vehicle-specs'
  AND auth.uid() IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.vehicles v
    WHERE v.user_id = auth.uid()
    AND v.registration_number || '.json' = name
  )
);