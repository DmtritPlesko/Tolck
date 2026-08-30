-- Allow students to view their teachers' profiles
CREATE POLICY "Students can view teacher profiles"
ON public.profiles
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_relationships ur
    WHERE ur.parent_user_id = profiles.id
    AND ur.child_user_id = auth.uid()
  )
);