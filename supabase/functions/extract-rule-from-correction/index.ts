// Edge function: extract a grammatical rule from a user correction of
// a generated sentence. Stores the raw correction, asks the AI to
// generalize "what rule was violated", embeds it, and either bumps
// evidence_count on a near-duplicate or creates a new pending rule.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { labelToCode, resolveLanguageProfile } from "../_shared/grammarContract.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RATE_KEY = "extract-rule-from-correction";

const schema = z.object({
  // Optional: the client may not know the profile id (e.g. a lesson whose
  // course was never run through language detection). We then resolve it from
  // module/lesson/course, or create a conservative stub so the correction is
  // never lost.
  languageProfileId: z.string().uuid().nullish(),
  targetLanguage: z.string().max(100).nullish(),
  originalText: z.string().min(1).max(4000),
  correctedText: z.string().min(1).max(4000),
  userComment: z.string().max(2000).optional().default(""),
  courseId: z.string().uuid().optional().nullable(),
  moduleId: z.string().uuid().optional().nullable(),
  lessonId: z.string().uuid().optional().nullable(),
  exerciseType: z.string().max(80).optional().nullable(),
});

const LOVABLE = "https://ai.gateway.lovable.dev/v1";

async function callJSON(apiKey: string, system: string, user: string) {
  const res = await fetch(`${LOVABLE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`AI error ${res.status}: ${txt}`);
  }
  const data = await res.json();
  let content: string = data.choices?.[0]?.message?.content ?? "";
  content = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const m = content.match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : content);
}

async function embed(apiKey: string, text: string): Promise<number[] | null> {
  try {
    const res = await fetch(`${LOVABLE}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-embedding-001",
        input: text,
        dimensions: 1536,
      }),
    });
    if (!res.ok) {
      console.warn("embed failed", res.status, await res.text());
      return null;
    }
    const data = await res.json();
    return data?.data?.[0]?.embedding ?? null;
  } catch (e) {
    console.warn("embed exception", e);
    return null;
  }
}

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
    const token = authHeader.replace("Bearer ", "");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: { user }, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rl = await checkRateLimit(user.id, RATE_KEY, corsHeaders);
    if (rl) return rl;

    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parsed.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const input = parsed.data;

    if (input.originalText.trim() === input.correctedText.trim()) {
      return new Response(JSON.stringify({ error: "No changes detected" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // The UI passes ids from its routes, which do not always match the column
    // they land in (e.g. /course/:id is a module page). Validate every id
    // against its table and re-route mismatches, otherwise the insert dies on
    // a foreign key violation.
    const exists = async (table: string, id: string) => {
      const { data } = await supabase.from(table).select("id").eq("id", id).maybeSingle();
      return !!data;
    };

    if (input.courseId && !(await exists("courses", input.courseId))) {
      const asModule = await exists("modules", input.courseId);
      const asLesson = !asModule && (await exists("lessons", input.courseId));
      if (asModule && !input.moduleId) input.moduleId = input.courseId;
      else if (asLesson && !input.lessonId) input.lessonId = input.courseId;
      input.courseId = null;
    }
    if (input.moduleId && !(await exists("modules", input.moduleId))) {
      const asLesson = await exists("lessons", input.moduleId);
      if (asLesson && !input.lessonId) input.lessonId = input.moduleId;
      input.moduleId = null;
    }
    if (input.lessonId && !(await exists("lessons", input.lessonId))) {
      input.lessonId = null;
    }


    // Resolve the profile from the strongest available signal. The button is
    // now always visible in the UI, so the id is often absent.
    const resolution = await resolveLanguageProfile({
      profileId: input.languageProfileId ?? null,
      moduleId: input.moduleId ?? null,
      lessonId: input.lessonId ?? null,
      courseId: input.courseId ?? null,
      name: input.targetLanguage ?? null,
    });

    let profile = resolution.profile;

    // No profile at all → create a conservative stub so corrections start
    // accumulating immediately instead of being rejected.
    if (!profile) {
      let label = input.targetLanguage ?? null;
      if (!label && input.moduleId) {
        const { data: mod } = await supabase
          .from("modules")
          .select("target_language")
          .eq("id", input.moduleId)
          .maybeSingle();
        label = mod?.target_language ?? null;
      }
      if (!label) {
        return new Response(
          JSON.stringify({ error: "Не удалось определить язык для этой правки" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const code = labelToCode(label) ?? label.toLowerCase().slice(0, 20);
      const { data: created, error: createErr } = await supabase
        .from("language_profiles")
        .insert({
          language_code: code,
          language_name: label,
          is_confirmed: false,
          generation_mode: "CONSERVATIVE",
          documentation_level: "UNKNOWN",
          analysis_version: "stub-1.0",
          created_by: user.id,
        })
        .select("id, language_name, language_code, language_family, morphological_type, word_order, parent_profile_id, dialect_label, created_by")
        .single();
      if (createErr) {
        console.error("Failed to create stub profile:", createErr.message);
        return new Response(JSON.stringify({ error: "Language profile not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      profile = created as typeof profile;
      if (input.moduleId) {
        await supabase.from("modules").update({ language_profile_id: profile.id }).eq("id", input.moduleId);
      }
      if (input.courseId) {
        await supabase.from("courses").update({ language_profile_id: profile.id }).eq("id", input.courseId);
      }
      console.log(`Created stub language profile for "${label}" (${profile.id})`);
    }

    // Corrections from any authenticated user are accepted: they are stored as
    // PENDING rules and only affect generation after validation.

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    // Step 1: ask AI to extract the rule
    const sys = `You are a linguistic analyzer for ${profile.language_name} (${profile.language_code}).
A learner has corrected an AI-generated sentence. Your job is to identify the precise grammatical, morphological, syntactic, lexical or orthographic RULE that was violated, so we can teach the system to avoid this mistake in future generations.

Language context:
- Family: ${profile.language_family ?? "unknown"}
- Morphological type: ${profile.morphological_type ?? "unknown"}
- Word order: ${profile.word_order ?? "unknown"}
- Dialect: ${profile.dialect_label ?? "standard"}

Return STRICT JSON:
{
  "rule_category": "morphology" | "syntax" | "phonology" | "lexicon" | "orthography" | "pragmatics",
  "rule_summary": "one short sentence stating the rule (≤300 chars). Example: 'In Finnish, the object of a verb of consumption (eating, drinking) takes the partitive (-a/-ä) for partial action or the accusative (-n) for completed action.'",
  "rule_detail": {
    "trigger": "when this rule applies (concrete linguistic context)",
    "pattern": "structural pattern (use placeholders like SUBJ, VERB, OBJ-PARTITIVE)",
    "wrong_example": "the original incorrect form",
    "correct_example": "the corrected form",
    "explanation": "1-3 sentences explaining WHY"
  },
  "confidence": 0.0-1.0,
  "is_likely_dialect_specific": true | false,
  "uncertain": true | false
}

If the correction is just a typo / spelling fix with no grammatical pattern, return rule_category="orthography" with a generic note. If you cannot identify a clear pattern, set uncertain=true and confidence < 0.4.`;

    const usr = `ORIGINAL (AI-generated, wrong): ${input.originalText}
CORRECTED (by learner): ${input.correctedText}
LEARNER'S COMMENT: ${input.userComment || "(none)"}
EXERCISE TYPE: ${input.exerciseType ?? "n/a"}`;

    const extracted = await callJSON(apiKey, sys, usr);

    const ruleSummary = String(extracted.rule_summary ?? "").slice(0, 500);
    const ruleCategory = String(extracted.rule_category ?? "syntax");
    const ruleDetail = extracted.rule_detail ?? {};
    const confidence = Math.max(0, Math.min(1, Number(extracted.confidence ?? 0.5)));
    const uncertain = Boolean(extracted.uncertain);

    // Step 2: insert raw correction
    const { data: correction, error: corrErr } = await supabase
      .from("user_corrections")
      .insert({
        user_id: user.id,
        language_profile_id: profile.id,
        course_id: input.courseId ?? null,
        module_id: input.moduleId ?? null,
        lesson_id: input.lessonId ?? null,
        exercise_type: input.exerciseType ?? null,
        original_text: input.originalText,
        corrected_text: input.correctedText,
        user_comment: input.userComment || null,
        diff_analysis: ruleDetail,
        processed: false,
      })
      .select()
      .single();
    if (corrErr) throw corrErr;

    // Step 3: embed rule summary
    const vec = await embed(apiKey, `${ruleCategory}: ${ruleSummary}`);

    // Step 4: dedupe via match_learned_rules (if embedding succeeded)
    let mergedRuleId: string | null = null;
    if (vec) {
      const { data: matches } = await supabase.rpc("match_learned_rules", {
        query_embedding: vec,
        profile_id: profile.id,
        match_count: 1,
        min_similarity: 0.85,
      });
      const top = Array.isArray(matches) && matches.length > 0 ? matches[0] : null;
      if (top?.id) {
        mergedRuleId = top.id;
        // bump evidence
        const { data: existing } = await supabase
          .from("language_learned_rules")
          .select("evidence_count, confidence, status")
          .eq("id", top.id)
          .single();
        const newEv = (existing?.evidence_count ?? 1) + 1;
        const newConf = Math.min(1, (existing?.confidence ?? 0.5) + 0.05);
        await supabase
          .from("language_learned_rules")
          .update({
            evidence_count: newEv,
            confidence: newConf,
          })
          .eq("id", top.id);
      }
    }

    // Step 5: if no merge, create new pending rule
    let newRuleId: string | null = mergedRuleId;
    if (!mergedRuleId && !uncertain && ruleSummary) {
      const { data: inserted, error: ruleErr } = await supabase
        .from("language_learned_rules")
        .insert({
          language_profile_id: profile.id,
          rule_category: ruleCategory,
          rule_summary: ruleSummary,
          rule_detail: ruleDetail,
          confidence,
          evidence_count: 1,
          status: "pending",
          source: "user_correction",
          embedding: vec,
          created_by: user.id,
        })
        .select("id")
        .single();
      if (ruleErr) {
        console.warn("rule insert failed", ruleErr);
      } else {
        newRuleId = inserted.id;
      }
    }

    // Step 6: link correction to rule
    if (newRuleId) {
      await supabase
        .from("user_corrections")
        .update({ extracted_rule_id: newRuleId, processed: true })
        .eq("id", correction.id);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        correctionId: correction.id,
        ruleId: newRuleId,
        merged: !!mergedRuleId,
        rule_summary: ruleSummary,
        rule_category: ruleCategory,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("extract-rule-from-correction error", e);
    return new Response(JSON.stringify({ error: (e as Error).message || "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
