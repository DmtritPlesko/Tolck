import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const allowedPhases = new Set([
  "before_login",
  "login_success",
  "login_failure",
  "existing_session",
  "duplicate_submit_blocked",
  "diagnostic_error",
]);

const normalizeEmail = (value: unknown) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const cleanString = (value: unknown, maxLength = 500) =>
  typeof value === "string" ? value.slice(0, maxLength) : null;

const cleanScalarString = (value: unknown, maxLength = 500) =>
  typeof value === "string" || typeof value === "number" ? String(value).slice(0, maxLength) : null;

const maskEmail = (email: string) => {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email ? "***" : null;
  return `${local.slice(0, 2)}***@${domain}`;
};

const sha256 = async (text: string) => {
  if (!text) return null;
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const normalizedEmail = normalizeEmail(body.email ?? body.normalized_email);
    const phase = allowedPhases.has(body.phase) ? body.phase : "diagnostic_error";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let lookup = {
      user_exists: false,
      email_confirmed: false,
      banned: false,
      has_password: false,
      providers: [] as string[],
      identity_count: 0,
      last_sign_in_at: null as string | null,
      profile_exists: false,
      role_count: 0,
    };

    if (normalizedEmail) {
      const { data, error } = await supabase
        .rpc("auth_login_state_lookup", { _email: normalizedEmail })
        .maybeSingle();

      if (error) {
        console.error("auth_login_state_lookup failed", error);
      } else if (data) {
        lookup = {
          user_exists: Boolean(data.user_exists),
          email_confirmed: Boolean(data.email_confirmed),
          banned: Boolean(data.banned),
          has_password: Boolean(data.has_password),
          providers: Array.isArray(data.providers) ? data.providers : [],
          identity_count: Number(data.identity_count ?? 0),
          last_sign_in_at: data.last_sign_in_at ?? null,
          profile_exists: Boolean(data.profile_exists),
          role_count: Number(data.role_count ?? 0),
        };
      }
    }

    const authResponse = typeof body.auth_response === "object" && body.auth_response !== null
      ? body.auth_response
      : null;

    const record = {
      phase,
      attempt_id: cleanString(body.attempt_id, 120),
      domain: cleanString(body.domain, 255),
      page_url: cleanString(body.page_url, 1000),
      path: cleanString(body.path, 500),
      query_keys: Array.isArray(body.query_keys) ? body.query_keys.map(String).slice(0, 20) : [],
      referrer_domain: cleanString(body.referrer_domain, 255),
      normalized_email: normalizedEmail || null,
      email_hash: await sha256(normalizedEmail),
      email_masked: maskEmail(normalizedEmail),
      auth_user_exists: lookup.user_exists,
      auth_email_confirmed: lookup.email_confirmed,
      auth_banned: lookup.banned,
      auth_has_password: lookup.has_password,
      auth_providers: lookup.providers,
      auth_identity_count: lookup.identity_count,
      auth_last_sign_in_at: lookup.last_sign_in_at,
      app_profile_exists: lookup.profile_exists,
      app_role_count: lookup.role_count,
      existing_session_present: Boolean(body.existing_session_present ?? body.active_session_before),
      existing_session_user_matches: Boolean(body.active_session_user_matches),
      refresh_token_present: Boolean(body.refresh_token_present),
      auth_response: authResponse,
      auth_error_name: cleanString(body.auth_error_name, 120),
      auth_error_message: cleanString(body.auth_error_message, 500),
      auth_error_status: cleanScalarString(body.auth_error_status, 80),
      auth_error_code: cleanString(body.auth_error_code, 120),
      login_request_count: Number.isFinite(Number(body.login_request_count))
        ? Number(body.login_request_count)
        : 0,
      duplicate_auth_requests: Boolean(body.duplicate_auth_requests),
      duplicate_blocked: Boolean(body.duplicate_blocked),
      redirect_present: Boolean(body.redirect_present),
      redirect_count: Number.isFinite(Number(body.redirect_count)) ? Number(body.redirect_count) : 0,
      navigation_type: cleanString(body.navigation_type, 80),
      invite_mode: cleanString(body.invite_mode, 80),
      user_agent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
    };

    const { error: insertError } = await supabase.from("auth_debug_logs").insert(record);
    if (insertError) {
      console.error("auth_debug_logs insert failed", insertError);
    }

    console.log("auth_login_diagnostic", {
      phase,
      domain: record.domain,
      path: record.path,
      email_masked: record.email_masked,
      user_exists: lookup.user_exists,
      email_confirmed: lookup.email_confirmed,
      banned: lookup.banned,
      has_password: lookup.has_password,
      providers: lookup.providers,
      profile_exists: lookup.profile_exists,
      role_count: lookup.role_count,
      auth_error_name: record.auth_error_name,
      auth_error_message: record.auth_error_message,
      auth_error_status: record.auth_error_status,
      auth_error_code: record.auth_error_code,
      login_request_count: record.login_request_count,
      duplicate_auth_requests: record.duplicate_auth_requests,
      duplicate_blocked: record.duplicate_blocked,
      invite_mode: record.invite_mode,
    });

    return new Response(JSON.stringify({ ok: !insertError, lookup }), {
      status: insertError ? 500 : 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("auth-login-diagnostics fatal error", error);
    return new Response(JSON.stringify({ ok: false, error: "diagnostic_failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});