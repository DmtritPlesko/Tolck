-- Allow students to view modules assigned to them
CREATE POLICY "Students can view assigned modules"
ON public.modules
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.module_id = modules.id
    AND sa.student_id = auth.uid()
  )
);

-- Allow students to view lessons of assigned modules
CREATE POLICY "Students can view lessons of assigned modules"
ON public.lessons
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.modules m
    JOIN public.student_assignments sa ON sa.module_id = m.id
    WHERE m.id = lessons.module_id
    AND sa.student_id = auth.uid()
  )
);

-- Allow students to view lesson blocks of assigned modules
CREATE POLICY "Students can view blocks of assigned modules"
ON public.lesson_blocks
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.student_assignments sa ON sa.module_id = m.id
    WHERE l.id = lesson_blocks.lesson_id
    AND sa.student_id = auth.uid()
  )
);

-- Allow students to view words of assigned modules
CREATE POLICY "Students can view words of assigned modules"
ON public.words
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.module_id = words.module_id
    AND sa.student_id = auth.uid()
  )
);

-- Allow students to view lesson activities of assigned modules  
CREATE POLICY "Students can view activities of assigned modules"
ON public.lesson_activities
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    JOIN public.student_assignments sa ON sa.module_id = m.id
    WHERE l.id = lesson_activities.lesson_id
    AND sa.student_id = auth.uid()
  )
);