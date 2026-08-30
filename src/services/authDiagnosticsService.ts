import { supabase } from "@/integrations/supabase/client";

export interface AuthLookupState {
  user_exists: boolean;
  email_confirmed: boolean;
  banned: boolean;
  has_password: boolean;
  providers: string[];
  identity_count: number;
  last_sign_in_at?: string | null;
  profile_exists?: boolean;
  role_count?: number;
}

export interface AuthDiagnosticPayload {
  phase:
    | "before_login"
    | "login_success"
    | "login_failure"
    | "existing_session"
    | "duplicate_submit_blocked"
    | "diagnostic_error";
  attempt_id: string;
  email: string;
  active_session_before?: boolean;
  active_session_user_matches?: boolean;
  auth_error_name?: string | null;
  auth_error_message?: string | null;
  auth_error_status?: string | number | null;
  auth_error_code?: string | null;
  auth_response?: Record<string, unknown> | null;
  login_request_count?: number;
  duplicate_blocked?: boolean;
  duplicate_auth_requests?: boolean;
  existing_session_present?: boolean;
  refresh_token_present?: boolean;
  redirect_present?: boolean;
  invite_mode?: string | null;
}

const getReferrerDomain = () => {
  try {
    return document.referrer ? new URL(document.referrer).hostname : null;
  } catch {
    return null;
  }
};

const getNavigationType = () => {
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return entry?.type ?? "unknown";
};

const getRedirectCount = () => {
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return entry?.redirectCount ?? 0;
};

export const recordAuthLoginDiagnostic = async (
  payload: AuthDiagnosticPayload,
): Promise<AuthLookupState | null> => {
  try {
    const params = new URLSearchParams(window.location.search);
    const sessionSnapshot = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    const currentSession = sessionSnapshot.data.session;
    const { data, error } = await supabase.functions.invoke("auth-login-diagnostics", {
      body: {
        ...payload,
        domain: window.location.hostname,
        page_url: window.location.href,
        path: `${window.location.pathname}${window.location.search}`,
        query_keys: Array.from(params.keys()),
        referrer_domain: getReferrerDomain(),
        existing_session_present: payload.existing_session_present ?? Boolean(currentSession),
        refresh_token_present: payload.refresh_token_present ?? Boolean(currentSession?.refresh_token),
        redirect_present: payload.redirect_present ?? (getRedirectCount() > 0 || params.has("redirectedFrom")),
        redirect_count: getRedirectCount(),
        navigation_type: getNavigationType(),
      },
    });

    if (error) {
      console.warn("Auth diagnostic logging failed", error);
      return null;
    }

    return (data?.lookup as AuthLookupState | undefined) ?? null;
  } catch (error) {
    console.warn("Auth diagnostic logging failed", error);
    return null;
  }
};