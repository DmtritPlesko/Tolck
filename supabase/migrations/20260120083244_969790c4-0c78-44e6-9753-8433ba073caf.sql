-- Update accept_direct_invite function to determine relationship_type from inviter's role
CREATE OR REPLACE FUNCTION public.accept_direct_invite(_inviter_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_inviter_role text;
  v_relationship_type text;
BEGIN
  -- Get inviter's role (prioritize parent, then teacher)
  SELECT 
    CASE 
      WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role = 'parent') THEN 'parent'
      WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role = 'teacher') THEN 'teacher'
      ELSE NULL
    END INTO v_inviter_role;
  
  -- Validate that the inviter has a valid role
  IF v_inviter_role IS NULL THEN
    RETURN false;
  END IF;
  
  -- Set relationship type based on inviter role
  v_relationship_type := v_inviter_role;
  
  -- Check if relationship already exists
  IF EXISTS (
    SELECT 1 FROM public.user_relationships
    WHERE parent_user_id = _inviter_id AND child_user_id = _user_id
  ) THEN
    RETURN true; -- Already connected, return success
  END IF;
  
  -- Create the relationship
  INSERT INTO public.user_relationships (parent_user_id, child_user_id, relationship_type)
  VALUES (_inviter_id, _user_id, v_relationship_type)
  ON CONFLICT DO NOTHING;
  
  RETURN true;
END;
$function$;

-- Create a new function to get inviter info for direct links
CREATE OR REPLACE FUNCTION public.get_inviter_info(_inviter_id uuid)
 RETURNS TABLE(display_name text, relationship_type text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT 
    p.display_name,
    CASE 
      WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role = 'parent') THEN 'parent'
      WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _inviter_id AND role = 'teacher') THEN 'teacher'
      ELSE 'teacher'
    END as relationship_type
  FROM public.profiles p
  WHERE p.id = _inviter_id
  LIMIT 1
$function$;