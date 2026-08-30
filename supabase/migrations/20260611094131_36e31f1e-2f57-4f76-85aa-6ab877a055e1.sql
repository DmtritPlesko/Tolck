
-- Fix course-covers storage RLS so authenticated users can upload/replace module covers
DROP POLICY IF EXISTS "Users can update their own course covers" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own course covers" ON storage.objects;

CREATE POLICY "Authenticated users can upload course covers"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'course-covers');

CREATE POLICY "Authenticated users can update course covers"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'course-covers')
WITH CHECK (bucket_id = 'course-covers');

CREATE POLICY "Authenticated users can delete course covers"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'course-covers');
