
-- 1) language_profiles: restrict SELECT to creator + supervisor
DROP POLICY IF EXISTS "Authenticated users can view language profiles" ON public.language_profiles;
CREATE POLICY "Users can view own language profiles"
ON public.language_profiles
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR (created_by IS NOT NULL AND public.is_supervisor_of(auth.uid(), created_by))
);

-- 2) user_corrections: restrict UPDATE to owner only
DROP POLICY IF EXISTS "Update own corrections" ON public.user_corrections;
CREATE POLICY "Update own corrections"
ON public.user_corrections
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- 3) dish_image_cache: tighten UPDATE/INSERT (was true/true)
DROP POLICY IF EXISTS "Authenticated users can update dish cache" ON public.dish_image_cache;
DROP POLICY IF EXISTS "Authenticated users can insert into dish cache" ON public.dish_image_cache;

CREATE POLICY "Authenticated users can insert into dish cache"
ON public.dish_image_cache
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update dish cache"
ON public.dish_image_cache
FOR UPDATE
TO authenticated
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- 4) course-files: allow assigned students to read teacher files
DROP POLICY IF EXISTS "Assigned students can view course files" ON storage.objects;
CREATE POLICY "Assigned students can view course files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'course-files'
  AND EXISTS (
    SELECT 1
    FROM public.student_assignments sa
    WHERE sa.student_id = auth.uid()
      AND sa.teacher_id::text = (storage.foldername(name))[1]
  )
);
