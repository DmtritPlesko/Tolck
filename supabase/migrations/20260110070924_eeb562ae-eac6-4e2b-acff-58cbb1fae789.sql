-- Create storage bucket for course covers
INSERT INTO storage.buckets (id, name, public)
VALUES ('course-covers', 'course-covers', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload their own course covers
CREATE POLICY "Users can upload course covers"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'course-covers' 
  AND auth.uid() IS NOT NULL
);

-- Allow authenticated users to update their own course covers
CREATE POLICY "Users can update course covers"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'course-covers' 
  AND auth.uid() IS NOT NULL
);

-- Allow authenticated users to delete their own course covers
CREATE POLICY "Users can delete course covers"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'course-covers' 
  AND auth.uid() IS NOT NULL
);

-- Allow public read access to course covers
CREATE POLICY "Course covers are publicly accessible"
ON storage.objects
FOR SELECT
USING (bucket_id = 'course-covers');