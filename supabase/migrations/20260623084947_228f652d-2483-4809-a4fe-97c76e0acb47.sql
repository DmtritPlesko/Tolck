
DROP POLICY IF EXISTS "Authenticated users can view language profiles" ON public.language_profiles;

CREATE POLICY "Users can view accessible language profiles"
ON public.language_profiles
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.courses c
    WHERE c.language_profile_id = language_profiles.id
      AND (
        c.owner_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.modules m
          JOIN public.student_assignments sa ON sa.module_id = m.id
          WHERE m.course_id = c.id AND sa.student_id = auth.uid()
        )
      )
  )
);

CREATE POLICY "Students can view assigned courses"
ON public.courses
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.modules m
    JOIN public.student_assignments sa ON sa.module_id = m.id
    WHERE m.course_id = courses.id
      AND sa.student_id = auth.uid()
  )
);
