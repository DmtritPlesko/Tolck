
DROP POLICY IF EXISTS "Students can update their own assignments" ON public.student_assignments;
CREATE POLICY "Students can update their own assignments"
ON public.student_assignments
FOR UPDATE
USING (auth.uid() = student_id)
WITH CHECK (
  auth.uid() = student_id
  AND EXISTS (
    SELECT 1 FROM public.student_assignments orig
    WHERE orig.id = student_assignments.id
      AND orig.student_id      = student_assignments.student_id
      AND orig.teacher_id      IS NOT DISTINCT FROM student_assignments.teacher_id
      AND orig.module_id       IS NOT DISTINCT FROM student_assignments.module_id
      AND orig.lesson_id       IS NOT DISTINCT FROM student_assignments.lesson_id
      AND orig.assignment_type IS NOT DISTINCT FROM student_assignments.assignment_type
      AND orig.game_type       IS NOT DISTINCT FROM student_assignments.game_type
      AND orig.word_ids        IS NOT DISTINCT FROM student_assignments.word_ids
      AND orig.title           IS NOT DISTINCT FROM student_assignments.title
      AND orig.description     IS NOT DISTINCT FROM student_assignments.description
      AND orig.due_date        IS NOT DISTINCT FROM student_assignments.due_date
      AND orig.created_at      IS NOT DISTINCT FROM student_assignments.created_at
  )
);

CREATE OR REPLACE FUNCTION public.cleanup_email_unsubscribe_tokens()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count integer;
BEGIN
  DELETE FROM public.email_unsubscribe_tokens
  WHERE used_at IS NOT NULL
     OR created_at < now() - interval '90 days';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_email_unsubscribe_tokens() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cleanup_email_unsubscribe_tokens() FROM anon;
REVOKE ALL ON FUNCTION public.cleanup_email_unsubscribe_tokens() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_email_unsubscribe_tokens() TO service_role;
