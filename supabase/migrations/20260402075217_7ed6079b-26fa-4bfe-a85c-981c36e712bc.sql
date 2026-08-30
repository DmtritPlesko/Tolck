
-- Fix: delete duplicate roles for users who have multiple
DELETE FROM public.user_roles a
USING public.user_roles b
WHERE a.user_id = b.user_id
  AND a.created_at > b.created_at
  AND a.user_id = 'b38f2cdd-7a1e-493e-8af9-0549d8f0f8aa';

-- Replace set_initial_role to handle the unique constraint properly
CREATE OR REPLACE FUNCTION public.set_initial_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() != _user_id THEN
    RETURN false;
  END IF;

  -- Delete all existing roles for this user
  DELETE FROM public.user_roles WHERE user_id = _user_id;

  -- Insert the new role
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role);

  RETURN true;
END;
$function$;
