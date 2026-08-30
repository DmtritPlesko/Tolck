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

  -- Only remove the "primary" learning roles; preserve moderator/admin.
  DELETE FROM public.user_roles
  WHERE user_id = _user_id
    AND role IN ('student', 'teacher', 'parent');

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, _role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN true;
END;
$function$;