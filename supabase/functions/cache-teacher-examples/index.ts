import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MAX_EXAMPLES = 200;

const bodySchema = z.object({
  languageProfileId: z.string().uuid(),
  items: z
    .array(
      z.object({
        original: z.string().min(1).max(500),
        translation: z.string().min(1).max(500),
        tags: z.array(z.string().max(80)).max(10).optional(),
      }),
    )
    .min(1)
    .max(200),
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rl = await checkRateLimit(supabase, userData.user.id, "cache-teacher-examples", 60, 60);
    if (!rl.allowed) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { languageProfileId, items } = parsed.data;

    const { data: profile } = await supabase
      .from("language_profiles")
      .select("id, owner_id, teacher_examples")
      .eq("id", languageProfileId)
      .maybeSingle();
    if (!profile) {
      return new Response(JSON.stringify({ error: "Profile not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const existing: Array<{ original: string; translation: string; tags?: string[]; added_by?: string; added_at?: string }> =
      Array.isArray(profile.teacher_examples) ? profile.teacher_examples : [];

    const seen = new Set(existing.map((e) => `${e.original.toLowerCase()}::${e.translation.toLowerCase()}`));
    const additions = items
      .filter((it) => {
        const key = `${it.original.toLowerCase()}::${it.translation.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((it) => ({
        ...it,
        added_by: userData.user.id,
        added_at: new Date().toISOString(),
      }));

    const merged = [...additions, ...existing].slice(0, MAX_EXAMPLES);

    const { error: updErr } = await supabase
      .from("language_profiles")
      .update({ teacher_examples: merged })
      .eq("id", languageProfileId);
    if (updErr) throw updErr;

    return new Response(
      JSON.stringify({ ok: true, added: additions.length, total: merged.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("cache-teacher-examples error", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
