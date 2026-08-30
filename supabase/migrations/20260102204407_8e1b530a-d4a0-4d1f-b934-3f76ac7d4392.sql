-- Create storage bucket for course files
INSERT INTO storage.buckets (id, name, public)
VALUES ('course-files', 'course-files', false)
ON CONFLICT (id) DO NOTHING;

-- Policy for users to upload their own files
CREATE POLICY "Users can upload course files"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'course-files' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy for users to view their own files
CREATE POLICY "Users can view own course files"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'course-files' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy for users to delete their own files
CREATE POLICY "Users can delete own course files"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'course-files' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);