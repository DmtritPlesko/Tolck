import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { buildFullContract, resolveLanguageProfile } from "../_shared/grammarContract.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const bodySchema = z.object({
  words: z.array(z.string().min(1).max(100)).min(1).max(200),
  sourceLanguage: z.string().min(1).max(100).optional(),
  sourceLanguageCode: z.string().max(20).optional(),
  targetLanguage: z.string().max(50).optional(), // default Russian
  languageProfileId: z.string().uuid().nullish(),
  moduleId: z.string().uuid().nullish(),
  courseId: z.string().uuid().nullish(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(
      token,
    );
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rateLimitResponse = await checkRateLimit(
      user.id,
      "translate-word",
      corsHeaders,
    );
    if (rateLimitResponse) return rateLimitResponse;

    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({
          error: "Invalid input",
          details: parsed.error.errors[0]?.message,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const {
      words,
      sourceLanguage,
      sourceLanguageCode,
      targetLanguage = "Russian",
      languageProfileId,
      moduleId,
      courseId,
    } = parsed.data;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const srcLabel = sourceLanguage
      ? `${sourceLanguage}${sourceLanguageCode ? ` (${sourceLanguageCode})` : ""}`
      : "the source language (auto-detect from the word itself)";

    // Anchor translations to the verified language profile: without it the
    // model silently invents dictionary forms for rare languages.
    const { profile: langProfile, profileId, source: profileSource } = await resolveLanguageProfile({
      profileId: languageProfileId ?? null,
      moduleId: moduleId ?? null,
      courseId: courseId ?? null,
      code: sourceLanguageCode ?? null,
      name: sourceLanguage ?? null,
    });

    const grammarContract = await buildFullContract(langProfile);

    const systemPrompt =
      `${grammarContract}

You are a precise bilingual dictionary. For each input word, provide its most common, accurate dictionary translation from ${srcLabel} into ${targetLanguage}.

Rules:
- Return ONLY a JSON object: {"translations":[{"word":"<original>","translation":"<${targetLanguage} translation>"}, ...]}
- Preserve the exact original spelling of each "word".
- Give the base/dictionary form of the translation (short — 1-3 words).
- If a word is ambiguous, pick the most frequent meaning.
- If you truly cannot translate a word, return an empty string for its translation.
- No markdown, no commentary, no code fences.`;

    const userPrompt = `Translate these words:\n${
      words.map((w, i) => `${i + 1}. ${w}`).join("\n")
    }`;

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-lite",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          response_format: { type: "json_object" },
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI API error:", response.status, errorText);
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits." }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? "";

    let parsedContent: { translations?: Array<{ word: string; translation: string }> } = {};
    try {
      let clean = content.trim();
      if (clean.startsWith("```json")) clean = clean.slice(7);
      if (clean.startsWith("```")) clean = clean.slice(3);
      if (clean.endsWith("```")) clean = clean.slice(0, -3);
      parsedContent = JSON.parse(clean.trim());
    } catch (e) {
      console.error("JSON parse error:", e);
      throw new Error("Failed to parse AI response");
    }

    const translations = Array.isArray(parsedContent.translations)
      ? parsedContent.translations
      : [];

    // Ensure every input word has a slot (preserve order, exact spelling)
    const map = new Map<string, string>();
    for (const t of translations) {
      if (t && typeof t.word === "string" && typeof t.translation === "string") {
        map.set(t.word.trim().toLowerCase(), t.translation.trim());
      }
    }
    const result = words.map((w) => ({
      word: w,
      translation: map.get(w.trim().toLowerCase()) ?? "",
    }));

    return new Response(JSON.stringify({ translations: result, languageProfileId: profileId, profileUsed: !!profileId, profileSource }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in translate-word:", error);
    return new Response(JSON.stringify({ error: "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
