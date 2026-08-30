-- Drop existing overly permissive storage policies for course-covers bucket
DROP POLICY IF EXISTS "Users can upload course covers" ON storage.objects;
DROP POLICY IF EXISTS "Users can update course covers" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete course covers" ON storage.objects;

-- Create ownership-based storage policies
-- Users can only upload covers for courses they own
CREATE POLICY "Users can upload covers for owned courses"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'course-covers'
  AND auth.uid() IS NOT NULL
  AND (
    -- Extract course ID from filename pattern: covers/{courseId}-{timestamp}.{ext}
    EXISTS (
      SELECT 1 FROM public.courses
      WHERE owner_id = auth.uid()
      AND id::text = split_part(split_part(name, '/', 2), '-', 1)
    )
  )
);

-- Users can only update covers for courses they own
CREATE POLICY "Users can update covers for owned courses"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'course-covers'
  AND auth.uid() IS NOT NULL
  AND (
    EXISTS (
      SELECT 1 FROM public.courses
      WHERE owner_id = auth.uid()
      AND id::text = split_part(split_part(name, '/', 2), '-', 1)
    )
  )
);

-- Users can only delete covers for courses they own
CREATE POLICY "Users can delete covers for owned courses"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'course-covers'
  AND auth.uid() IS NOT NULL
  AND (
    EXISTS (
      SELECT 1 FROM public.courses
      WHERE owner_id = auth.uid()
      AND id::text = split_part(split_part(name, '/', 2), '-', 1)
    )
  )
);