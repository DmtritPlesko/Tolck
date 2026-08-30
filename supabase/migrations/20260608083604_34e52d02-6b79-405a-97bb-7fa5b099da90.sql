-- Restrict student updates on student_assignments to safe columns only
CREATE OR REPLACE FUNCTION public.prevent_student_assignment_tampering()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If the updater is the student (not the teacher), forbid changes to
  -- ownership/identity columns. Students may only flip completion fields.
  IF auth.uid() = OLD.student_id AND auth.uid() <> OLD.teacher_id THEN
    IF NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.teacher_id IS DISTINCT FROM OLD.teacher_id
       OR NEW.module_id IS DISTINCT FROM OLD.module_id
       OR NEW.lesson_id IS DISTINCT FROM OLD.lesson_id
       OR NEW.course_id IS DISTINCT FROM OLD.course_id
       OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at
       OR NEW.due_date IS DISTINCT FROM OLD.due_date
    THEN
      RAISE EXCEPTION 'Students may only update completion status on their assignments';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_student_assignment_tampering ON public.student_assignments;
CREATE TRIGGER trg_prevent_student_assignment_tampering
BEFORE UPDATE ON public.student_assignments
FOR EACH ROW EXECUTE FUNCTION public.prevent_student_assignment_tampering();

-- Tighten the student UPDATE policy with a WITH CHECK so the row still
-- belongs to them after update (defense in depth alongside the trigger).
DROP POLICY IF EXISTS "Students can update their own assignments" ON public.student_assignments;
CREATE POLICY "Students can update their own assignments"
ON public.student_assignments
FOR UPDATE
TO authenticated
USING (auth.uid() = student_id)
WITH CHECK (auth.uid() = student_id);