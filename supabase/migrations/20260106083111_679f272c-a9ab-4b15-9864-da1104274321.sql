-- Drop the overly permissive policy that exposes all emails
DROP POLICY IF EXISTS "Anyone can view invitation by token" ON public.invitations;

-- Create SECURITY DEFINER function for safe token-based lookup
-- Returns only the invitation matching the specific token (not all invitations)
CREATE OR REPLACE FUNCTION public.get_invitation_by_token(_token text)
RETURNS TABLE (
  id uuid,
  inviter_id uuid,
  relationship_type text,
  status text,
  expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    id,
    inviter_id,
    relationship_type,
    status,
    expires_at
  FROM public.invitations
  WHERE token = _token
    AND status = 'pending'
    AND expires_at > now()
  LIMIT 1
$$;

-- Create SECURITY DEFINER function to accept invitation
CREATE OR REPLACE FUNCTION public.accept_invitation(_token text, _user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation RECORD;
BEGIN
  -- Get the invitation
  SELECT * INTO v_invitation
  FROM public.invitations
  WHERE token = _token
    AND status = 'pending'
    AND expires_at > now();
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Update invitation status
  UPDATE public.invitations
  SET status = 'accepted',
      accepted_at = now()
  WHERE id = v_invitation.id;
  
  -- Create the relationship
  INSERT INTO public.user_relationships (parent_user_id, child_user_id, relationship_type)
  VALUES (v_invitation.inviter_id, _user_id, v_invitation.relationship_type)
  ON CONFLICT DO NOTHING;
  
  RETURN true;
END;
$$;