CREATE TABLE IF NOT EXISTS public.auth_debug_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  phase text NOT NULL CHECK (phase IN ('before_login', 'login_success', 'login_failure', 'existing_session', 'duplicate_submit_blocked', 'diagnostic_error')),
  attempt_id text,
  domain text,
  page_url text,
  path text,
  query_keys text[],
  referrer_domain text,
  normalized_email text,
  email_hash text,
  email_masked text,
  user_agent text,
  auth_user_exists boolean,
  auth_email_confirmed boolean,
  auth_banned boolean,
  auth_has_password boolean,
  auth_providers text[],
  auth_identity_count integer,
  auth_last_sign_in_at timestamptz,
  app_profile_exists boolean,
  app_role_count integer,
  existing_session_present boolean,
  existing_session_user_matches boolean,
  refresh_token_present boolean,
  auth_response jsonb,
  auth_error_name text,
  auth_error_message text,
  auth_error_status text,
  auth_error_code text,
  login_request_count integer,
  duplicate_auth_requests boolean,
  duplicate_blocked boolean,
  redirect_present boolean,
  redirect_count integer,
  navigation_type text,
  invite_mode text
);

GRANT ALL ON public.auth_debug_logs TO service_role;

ALTER TABLE public.auth_debug_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can manage auth debug logs" ON public.auth_debug_logs;
CREATE POLICY "Service role can manage auth debug logs"
ON public.auth_debug_logs
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

DROP FUNCTION IF EXISTS public.auth_login_state_lookup(text);

CREATE OR REPLACE FUNCTION public.auth_login_state_lookup(_email text)
RETURNS TABLE(
  user_exists boolean,
  email_confirmed boolean,
  banned boolean,
  has_password boolean,
  providers text[],
  identity_count integer,
  last_sign_in_at timestamptz,
  profile_exists boolean,
  role_count integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  WITH normalized AS (
    SELECT lower(btrim(_email)) AS email
  ),
  matched_user AS (
    SELECT u.id, u.email_confirmed_at, u.confirmed_at, u.banned_until, u.encrypted_password, u.last_sign_in_at
    FROM auth.users u, normalized n
    WHERE lower(btrim(u.email)) = n.email
      AND u.deleted_at IS NULL
    ORDER BY u.created_at ASC
    LIMIT 1
  ),
  matched_identities AS (
    SELECT i.provider
    FROM auth.identities i
    JOIN matched_user u ON u.id = i.user_id
  )
  SELECT
    EXISTS (SELECT 1 FROM matched_user) AS user_exists,
    COALESCE((SELECT (email_confirmed_at IS NOT NULL OR confirmed_at IS NOT NULL) FROM matched_user), false) AS email_confirmed,
    COALESCE((SELECT banned_until IS NOT NULL AND banned_until > now() FROM matched_user), false) AS banned,
    COALESCE((SELECT encrypted_password IS NOT NULL AND encrypted_password <> '' FROM matched_user), false) AS has_password,
    COALESCE((SELECT array_agg(DISTINCT provider) FROM matched_identities), ARRAY[]::text[]) AS providers,
    COALESCE((SELECT count(*)::integer FROM matched_identities), 0) AS identity_count,
    (SELECT last_sign_in_at FROM matched_user) AS last_sign_in_at,
    EXISTS (SELECT 1 FROM public.profiles p JOIN matched_user u ON u.id = p.id) AS profile_exists,
    COALESCE((SELECT count(*)::integer FROM public.user_roles ur JOIN matched_user u ON u.id = ur.user_id), 0) AS role_count;
$$;

REVOKE ALL ON FUNCTION public.auth_login_state_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auth_login_state_lookup(text) TO service_role;