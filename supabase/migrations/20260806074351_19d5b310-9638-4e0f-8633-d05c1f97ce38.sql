-- Remove the permissive self-service INSERT policy that allowed any authenticated
-- user to declare themselves supervisor of an arbitrary account.
DROP POLICY IF EXISTS "Parents/teachers can create relationships" ON public.user_relationships;

-- Revoke direct INSERT privilege; relationships are created only by the
-- SECURITY DEFINER invitation-acceptance functions (accept_invitation,
-- accept_direct_invite), which require the child user's own action.
REVOKE INSERT ON public.user_relationships FROM authenticated;
REVOKE INSERT ON public.user_relationships FROM anon;
GRANT ALL ON public.user_relationships TO service_role;