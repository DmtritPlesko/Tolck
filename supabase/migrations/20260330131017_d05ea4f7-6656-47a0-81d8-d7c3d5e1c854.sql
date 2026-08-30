
-- Fix 1: Restrict user_roles INSERT to only 'student' role (trigger handles default, this is defense in depth)
DROP POLICY IF EXISTS "Users can insert own roles" ON public.user_roles;

CREATE POLICY "Users can only self-assign student role"
ON public.user_roles FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND role = 'student'
);

-- Fix 2: Add UPDATE/DELETE policies for course-covers storage bucket
CREATE POLICY "Users can update their own course covers"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'course-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can delete their own course covers"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'course-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
