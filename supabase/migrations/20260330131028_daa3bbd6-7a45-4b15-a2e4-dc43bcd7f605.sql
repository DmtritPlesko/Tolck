
-- Create a secure function to set role during registration
-- This runs as SECURITY DEFINER so it can update user_roles
CREATE OR REPLACE FUNCTION public.set_initial_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only allow the user themselves to set their own role
  IF auth.uid() != _user_id THEN
    RETURN false;
  END IF;

  -- Update the existing role (created by trigger) to the requested role
  UPDATE public.user_roles
  SET role = _role
  WHERE user_id = _user_id;

  RETURN true;
END;
$$;
