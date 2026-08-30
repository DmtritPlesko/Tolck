
CREATE OR REPLACE FUNCTION public.get_inviter_info(_inviter_id uuid)
RETURNS TABLE(display_name text, relationship_type text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT 
    p.display_name,
    CASE 
      WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role = 'parent') THEN 'parent'
      WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role = 'teacher') THEN 'teacher'
      ELSE 'teacher'
    END as relationship_type
  FROM public.profiles p
  WHERE p.id = _inviter_id
    AND (
      -- The inviter must have a teacher or parent role to be a valid inviter
      EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role IN ('teacher', 'parent'))
    )
    AND (
      -- Allow if caller is the inviter themselves
      auth.uid() = _inviter_id
      -- Allow if caller is related to this user
      OR is_supervisor_of(auth.uid(), _inviter_id)
      OR is_supervisor_of(_inviter_id, auth.uid())
      -- Allow if there's a pending invitation from this inviter (for unauthenticated invite links)
      OR EXISTS (
        SELECT 1 FROM public.invitations 
        WHERE inviter_id = _inviter_id 
        AND status = 'pending' 
        AND expires_at > now()
      )
      -- Allow for direct invite links: inviter must be a teacher/parent (already checked above)
      -- This allows unauthenticated users on /auth?invite=ID to see the inviter name
      OR auth.uid() IS NULL
    )
  LIMIT 1
$$;
