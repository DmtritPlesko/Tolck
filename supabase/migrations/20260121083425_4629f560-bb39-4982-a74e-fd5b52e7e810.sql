-- Add lesson_id column to student_assignments
ALTER TABLE public.student_assignments
ADD COLUMN lesson_id uuid REFERENCES public.lessons(id) ON DELETE CASCADE;

-- Add index for performance
CREATE INDEX idx_student_assignments_lesson_id ON public.student_assignments(lesson_id);

-- Allow students to view directly assigned lessons
CREATE POLICY "Students can view directly assigned lessons"
ON public.lessons
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.lesson_id = lessons.id
    AND sa.student_id = auth.uid()
  )
);

-- Allow students to view lesson blocks of directly assigned lessons
CREATE POLICY "Students can view blocks of assigned lessons"
ON public.lesson_blocks
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.lesson_id = lesson_blocks.lesson_id
    AND sa.student_id = auth.uid()
  )
);

-- Allow students to view activities of directly assigned lessons
CREATE POLICY "Students can view activities of assigned lessons"
ON public.lesson_activities
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.lesson_id = lesson_activities.lesson_id
    AND sa.student_id = auth.uid()
  )
);