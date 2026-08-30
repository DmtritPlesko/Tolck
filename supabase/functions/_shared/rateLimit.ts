import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const RATE_LIMITS: Record<string, { maxRequests: number; windowSeconds: number }> = {
  "analyze-language": { maxRequests: 10, windowSeconds: 3600 },
  "generate-mini-course": { maxRequests: 5, windowSeconds: 3600 },
  "pedagogical-engine": { maxRequests: 20, windowSeconds: 3600 },
  "generate-exercises": { maxRequests: 20, windowSeconds: 3600 },
  "generate-exercise-content": { maxRequests: 20, windowSeconds: 3600 },
  "generate-cover": { maxRequests: 10, windowSeconds: 3600 },
  "generate-cultural-fact": { maxRequests: 20, windowSeconds: 3600 },
  "text-to-speech": { maxRequests: 30, windowSeconds: 3600 },
  "analyze-text": { maxRequests: 15, windowSeconds: 3600 },
  "extract-text": { maxRequests: 15, windowSeconds: 3600 },
  "search-materials": { maxRequests: 20, windowSeconds: 3600 },
  "send-invitation": { maxRequests: 5, windowSeconds: 3600 },
  "extract-rule-from-correction": { maxRequests: 30, windowSeconds: 3600 },
  "translate-word": { maxRequests: 60, windowSeconds: 3600 },
  "generate-starter-vocabulary": { maxRequests: 10, windowSeconds: 3600 },
};

export async function checkRateLimit(
  userId: string,
  functionName: string,
  corsHeaders: Record<string, string>
): Promise<Response | null> {
  const limits = RATE_LIMITS[functionName] || { maxRequests: 30, windowSeconds: 3600 };

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data, error } = await supabase.rpc("check_rate_limit", {
    _user_id: userId,
    _function_name: functionName,
    _max_requests: limits.maxRequests,
    _window_seconds: limits.windowSeconds,
  });

  if (error) {
    console.error("Rate limit check error:", error);
    // On error, allow the request (fail open)
    return null;
  }

  if (data === false) {
    return new Response(
      JSON.stringify({
        error: "Rate limit exceeded. Please try again later.",
        retryAfter: limits.windowSeconds,
      }),
      {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }

  return null;
}
