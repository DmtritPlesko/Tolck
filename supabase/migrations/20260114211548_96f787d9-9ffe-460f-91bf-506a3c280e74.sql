-- Create secure RPC function to accept direct invitations with role validation
CREATE OR REPLACE FUNCTION public.accept_direct_invite(_inviter_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_inviter_is_valid boolean;
BEGIN
  -- Validate that the inviter has a teacher or parent role
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _inviter_id 
    AND (role = 'teacher' OR role = 'parent')
  ) INTO v_inviter_is_valid;
  
  IF NOT v_inviter_is_valid THEN
    RETURN false;
  END IF;
  
  -- Check if relationship already exists
  IF EXISTS (
    SELECT 1 FROM public.user_relationships
    WHERE parent_user_id = _inviter_id AND child_user_id = _user_id
  ) THEN
    RETURN true; -- Already connected, return success
  END IF;
  
  -- Create the relationship
  INSERT INTO public.user_relationships (parent_user_id, child_user_id, relationship_type)
  VALUES (_inviter_id, _user_id, 'teacher')
  ON CONFLICT DO NOTHING;
  
  RETURN true;
END;
$$;