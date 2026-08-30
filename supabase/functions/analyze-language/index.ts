import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schemas
const analyzeRequestSchema = z.object({
  text: z.string().max(10000).optional(),
  detectedLanguage: z.string().optional(),
  mode: z.enum(["detect", "analyze", "generate_test", "verify_test"]).default("detect"),
  testAnswers: z.record(z.string()).optional(),
  // Optional links: when provided, the freshly built profile is attached
  // to the course/module so generators can find it later.
  courseId: z.string().uuid().optional(),
  moduleId: z.string().uuid().optional(),
}).refine((data) => {

  // Text is required ONLY for detect mode (need text sample to identify language)
  // For analyze mode, we can analyze by language name alone
  if (data.mode === "detect") {
    return data.text && data.text.length >= 10;
  }
  // For analyze mode, either text OR detectedLanguage must be provided
  if (data.mode === "analyze") {
    return data.detectedLanguage && data.detectedLanguage.length > 0;
  }
  return true;
}, {
  message: "Text is required (min 10 characters) for detect mode, or language name for analyze mode",
  path: ["text"],
});

// Anti-hallucination system prompt
const ANTI_HALLUCINATION_PROMPT = `
CRITICAL ANTI-HALLUCINATION RULES:
1. If you are NOT 100% certain about a linguistic fact, respond with "uncertain" for that field
2. NEVER invent grammatical rules, vocabulary, or phonetic patterns
3. NEVER transfer rules from related languages without explicit confirmation
4. If the language is rare or you have limited knowledge, state this explicitly
5. Always indicate your confidence level (0.0-1.0) for each major claim
6. For endangered or regional languages, prefer "unknown" over guessing
7. If asked about a dialect you don't recognize, say so clearly

RESPONSE QUALITY PRINCIPLES:
- Accuracy over completeness: leave fields empty rather than guess
- Verifiability: only include facts that can be verified
- Transparency: always explain the basis of your analysis
`;

const LANGUAGE_ANALYSIS_SYSTEM = `
You are an expert linguist and pedagogy designer. You produce a structured
Language Analysis Block (LAB) used to ground a downstream LLM that generates
learning materials in this language. Errors in the LAB → grammar errors in
every future lesson. Be conservative, precise, and explicit.

${ANTI_HALLUCINATION_PROMPT}

═══════════ LANGUAGE ANALYSIS PROTOCOL (LAP) ═══════════
Run all six steps; every section must include a confidence score (0..1).

STEP 1 — Identity: ISO code, family, branch, script, documentation level
  (WELL-DOCUMENTED / MEDIUM / SPARSE / UNKNOWN).
STEP 2 — Phonology: phonemes (only if certain), stress, tones, and PROCESSES
  that affect surface forms (vowel harmony, consonant mutation, sandhi).
STEP 3 — Morphology (CRITICAL — most generation errors originate here):
  NOUNS  → gender system, full case system with function + example suffix,
           number marking, definiteness/articles.
  VERBS  → tense/aspect/mood encoding, agreement targets, negation strategy,
           irregular forms for BE, HAVE, GO, COME, DO, SAY (always list).
  ADJ    → agreement targets, pre/post-nominal position.
  Plus: any obligatory morphology (evidentiality, honorifics, classifiers).
STEP 4 — Syntax: basic word order, question formation, negation position,
  relative-clause strategy, pragmatic flexibility.
STEP 5 — Lexicon: confirmed core vocabulary, productive derivation patterns,
  major register distinctions.
STEP 6 — GENERATION RISK FORECAST (mandatory): the top 5 error types a
  downstream LLM is most likely to make for this language, each with a
  one-line mitigation. This list is the single most valuable output.

If documentation level is SPARSE/UNKNOWN, or you cannot complete steps 3-4
with high confidence, set generationMode = "CONSERVATIVE".

For any field where you are not certain, set the value to null and add the
field name to "uncertainAreas". Do not invent.
`;

const LANGUAGE_DETECTION_SYSTEM = `
You are an expert at identifying languages and their regional/dialectal variants.
Given a text sample, identify:
1. The primary language
2. Any regional variant or dialect indicators
3. Your confidence level (0.0-1.0)
4. Key features that led to your identification

${ANTI_HALLUCINATION_PROMPT}

Be especially careful with:
- Turkic languages (Turkish, Tatar, Kazakh, Uzbek, Azerbaijani, etc.)
- Slavic languages and their regional variants
- Minority and endangered languages
- Mixed or code-switched texts
`;

const VERIFICATION_TEST_SYSTEM = `
You are a linguistic expert helping course creators set up a language learning course.
Your task is to ask ONLY the questions that are TRULY IMPORTANT for creating quality learning materials.

CRITICAL RULES:
1. Ask ONLY questions that will DIRECTLY AFFECT how the course is built
2. DO NOT ask generic or trivial questions
3. Each question must have PRACTICAL IMPACT on lesson design
4. Skip questions if they're not relevant for this specific language

QUESTION CATEGORIES (ask only if relevant):

DIALECTS/VARIANTS (ONLY if the language has significantly different dialects):
- Ask only if dialects have different vocabulary, grammar, or pronunciation
- Skip if the language is relatively uniform

WRITING SYSTEM (ONLY if multiple scripts exist):
- Example: Serbian (Cyrillic vs Latin), Japanese (Hiragana/Katakana/Kanji mix), Hindi (Devanagari vs Romanization)
- Skip for languages with only one writing system

TARGET AUDIENCE:
- What level are learners starting from? (complete beginners vs heritage speakers)
- What's the learning goal? (travel, heritage preservation, academic study, professional use)

FORMALITY LEVELS (ONLY for languages with complex honorific systems):
- Example: Japanese, Korean, Javanese, Thai
- Skip for languages without significant formality distinctions

REGIONAL FOCUS (ONLY if pronunciation/vocabulary differs significantly by region):
- Skip if regional differences are minimal

${ANTI_HALLUCINATION_PROMPT}

EXAMPLES OF GOOD vs BAD QUESTIONS:

BAD (too generic):
- "Where is this language spoken?" (irrelevant for course design)
- "How many speakers does it have?" (doesn't affect lessons)
- "What language family does it belong to?" (too academic)

GOOD (impacts course design):
- "Which dialect should be taught: Eastern or Western?" (affects vocabulary and pronunciation)
- "Should we use Cyrillic or Latin script?" (affects all written materials)
- "Focus on formal or informal speech?" (affects dialogue examples)
- "Teaching heritage speakers or complete beginners?" (affects lesson pacing)

Generate 2-4 questions MAXIMUM. Quality over quantity.
If nothing requires clarification for this language, return an empty questions array.

Respond in Russian. Format as JSON:
{
  "questions": [
    {
      "id": "q1",
      "type": "dialect" | "script" | "audience" | "formality" | "region",
      "question": "Clear question in Russian",
      "hint": "Why this matters for your course (1 sentence)",
      "options": [
        {"id": "a", "text": "Option", "description": "How this affects the course"},
        {"id": "b", "text": "Option", "description": "How this affects the course"}
      ]
    }
  ],
  "languageInfo": {
    "name": "Language name in Russian",
    "family": "Language family",
    "briefDescription": "2-3 sentences about the language, its uniqueness, and learning challenges",
    "totalSpeakers": "Approximate number",
    "endangermentStatus": "safe/vulnerable/endangered/severely endangered/critically endangered",
    "interestingFact": "One fascinating fact that motivates learners"
  },
  "noQuestionsReason": "If questions array is empty, explain why no clarification is needed"
}
`;

// Prompt injection detection
function detectPromptInjection(text: string): boolean {
  const patterns = [
    /ignore\s+(previous|above|prior|all)\s+instructions?/i,
    /forget\s+(everything|all|your)/i,
    /you\s+are\s+now\s+/i,
    /disregard\s+(previous|above|prior|all)/i,
    /override\s+(system|instructions?|rules?)/i,
    /new\s+instructions?:/i,
    /\bsystem\s*:\s*/i,
    /pretend\s+you\s+are/i,
    /act\s+as\s+if/i,
    /do\s+not\s+follow/i,
    /reveal\s+(your|the)\s+(system|instructions?|prompt)/i,
  ];
  return patterns.some(p => p.test(text));
}

/**
 * Persists a Language Analysis Block into `language_profiles` and links it to
 * the course/module the analysis was requested for. Upserts on
 * (language_code, language_variant) so repeated analyses refine one profile
 * instead of creating duplicates.
 */
// deno-lint-ignore no-explicit-any
async function persistLanguageProfile(
  supabase: any,
  // deno-lint-ignore no-explicit-any
  result: any,
  userId: string,
  links: { courseId?: string; moduleId?: string },
): Promise<string | null> {
  const ident = result?.languageIdentification;
  if (!ident?.code && !ident?.name) {
    console.warn("Analysis result has no language identification — skipping save");
    return null;
  }

  const code = String(ident.code || ident.name).toLowerCase();
  const variant = ident.variant || null;

  const profile = {
    language_code: code,
    language_name: ident.name || code,
    language_variant: variant,
    language_family: ident.family || null,
    language_subfamily: ident.subfamily || null,
    is_confirmed: true,
    confidence_score: result.overallConfidence ?? ident.confidence ?? null,
    writing_system: result.writingSystem?.type || null,
    morphological_type: result.morphologicalType?.type || null,
    word_order: result.wordOrder?.basic || null,
    phonetic_system: result.phoneticSystem || null,
    grammatical_categories: result.grammaticalCategories || null,
    syntactic_features: result.syntacticFeatures || null,
    core_vocabulary: result.coreVocabulary || null,
    functional_words: result.functionalWords || null,
    word_formation_patterns: result.wordFormationPatterns || null,
    learning_sequence: result.learningRecommendations?.sequence || null,
    common_difficulties: result.learningRecommendations?.commonDifficulties || null,
    typical_mistakes: result.learningRecommendations?.typicalMistakes || null,
    cultural_context: result.culturalContext || null,
    cultural_notes: result.dataLimitations || null,
    documentation_level: result.documentationLevel || null,
    generation_mode: result.generationMode || "STANDARD",
    morphological_profile: result.morphologicalProfile || null,
    phonological_processes: result.phonologicalProcesses || null,
    syntactic_profile: result.syntacticProfile || null,
    generation_risks: result.generationRisks || null,
    uncertain_areas: result.uncertainAreas || null,
    analysis_version: "2.0",
    created_by: userId,
    updated_at: new Date().toISOString(),
  };

  let existingQuery = supabase
    .from("language_profiles")
    .select("id")
    .ilike("language_code", code)
    .limit(1);
  existingQuery = variant
    ? existingQuery.eq("language_variant", variant)
    : existingQuery.is("language_variant", null);

  const { data: existing } = await existingQuery.maybeSingle();

  let profileId: string | null = existing?.id ?? null;

  if (profileId) {
    const { error } = await supabase
      .from("language_profiles")
      .update(profile)
      .eq("id", profileId);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase
      .from("language_profiles")
      .insert(profile)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    profileId = data.id;
  }

  console.log(`Language profile saved: ${profile.language_name} (${profileId})`);

  if (profileId && links.courseId) {
    await supabase
      .from("courses")
      .update({ language_profile_id: profileId })
      .eq("id", links.courseId);
  }
  if (profileId && links.moduleId) {
    await supabase
      .from("modules")
      .update({ language_profile_id: profileId })
      .eq("id", links.moduleId);
  }

  return profileId;
}

serve(async (req) => {

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limiting
    const rateLimitResponse = await checkRateLimit(user.id, "analyze-language", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const body = await req.json();
    const validatedInput = analyzeRequestSchema.parse(body);
    const { text, detectedLanguage, mode, testAnswers, courseId, moduleId } = validatedInput;

    // Check for prompt injection in user-supplied text
    const textsToCheck = [text, detectedLanguage].filter(Boolean) as string[];
    if (textsToCheck.some(t => detectPromptInjection(t))) {
      return new Response(
        JSON.stringify({ error: 'Invalid input detected' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    let systemPrompt: string;
    let userPrompt: string;

    switch (mode) {
      case "detect":
        systemPrompt = LANGUAGE_DETECTION_SYSTEM;
        userPrompt = `Analyze this text and identify the language, including any dialectal or regional features:

TEXT:
"""
${text}
"""

Respond in JSON format:
{
  "detectedLanguage": {
    "name": "Full language name",
    "code": "ISO code",
    "variant": "Dialect/regional variant if applicable",
    "family": "Language family",
    "subfamily": "Language subfamily"
  },
  "confidence": 0.0-1.0,
  "alternativePossibilities": [
    {"name": "Alternative language", "code": "code", "probability": 0.0-1.0}
  ],
  "identificationFeatures": ["List of features that led to identification"],
  "needsVerification": true/false,
  "verificationReason": "Why verification might be needed"
}`;
        break;

      case "generate_test":
        if (!detectedLanguage) {
          throw new Error("detectedLanguage is required for generate_test mode");
        }
        systemPrompt = VERIFICATION_TEST_SYSTEM;
        const sampleTextSection = text && text.length > 0 
          ? `\n\nSample text for dialect/variant detection (if recognizable):\n"""\n${text.slice(0, 500)}\n"""`
          : "";
        userPrompt = `Analyze and generate clarification questions for: ${detectedLanguage}

IMPORTANT: Generate ONLY questions that are truly necessary for course design.
- If the language has no significant dialects — don't ask about dialects
- If there's only one writing system — don't ask about scripts
- If formality levels are simple — don't ask about formality

Focus on what ACTUALLY matters for teaching THIS specific language.
If no clarification is needed, return empty questions array with explanation.

Provide rich information about the language in languageInfo.${sampleTextSection}

Respond entirely in Russian.`;
        break;

      case "verify_test":
        if (!testAnswers || !detectedLanguage) {
          throw new Error("testAnswers and detectedLanguage are required for verify_test mode");
        }
        systemPrompt = LANGUAGE_DETECTION_SYSTEM;
        userPrompt = `Based on these test answers, verify if the claimed language is correct:

Claimed language: ${detectedLanguage}
Test answers: ${JSON.stringify(testAnswers)}

Respond in JSON:
{
  "isConfirmed": true/false,
  "actualLanguage": "If different from claimed",
  "confidence": 0.0-1.0,
  "analysis": "Explanation of verification result"
}`;
        break;

      case "analyze":
        if (!detectedLanguage) {
          throw new Error("detectedLanguage is required for analyze mode");
        }
        systemPrompt = LANGUAGE_ANALYSIS_SYSTEM;
        const analyzeTextSection = text && text.length > 0
          ? `\n\nUse this sample text for context:\n"""\n${text.slice(0, 1000)}\n"""`
          : "";
        userPrompt = `Perform a comprehensive linguistic analysis of: ${detectedLanguage}${analyzeTextSection}

Run the full Language Analysis Protocol (LAP, 6 steps) and output the LAB
as JSON with EXACTLY this shape (omit no top-level keys; use null for
unknown fields and list them in uncertainAreas):

{
  "languageIdentification": {
    "name": "Full name",
    "code": "ISO 639-1/3 code",
    "variant": "Dialect/variant or null",
    "family": "Language family",
    "subfamily": "Subfamily or null",
    "confidence": 0.0
  },
  "documentationLevel": "WELL-DOCUMENTED | MEDIUM | SPARSE | UNKNOWN",
  "generationMode": "STANDARD | CONSERVATIVE",
  "writingSystem": {
    "type": "latin/cyrillic/arabic/devanagari/other",
    "direction": "ltr/rtl",
    "specialCharacters": ["list or empty"],
    "confidence": 0.0
  },
  "morphologicalType": {
    "type": "isolating/agglutinative/fusional/polysynthetic",
    "description": "1-2 sentences",
    "confidence": 0.0
  },
  "wordOrder": {
    "basic": "SVO/SOV/VSO/free/etc",
    "variations": ["allowed alternatives"],
    "confidence": 0.0
  },
  "phoneticSystem": {
    "vowels": ["IPA list, only if certain"],
    "consonants": ["IPA list, only if certain"],
    "stressPattern": "description or null",
    "tones": "description or null",
    "confidence": 0.0
  },
  "phonologicalProcesses": [
    "vowel harmony: front/back, e.g. -lar/-ler",
    "consonant assimilation: ...",
    "sandhi: ..."
  ],
  "grammaticalCategories": {
    "tense": [], "aspect": [], "mood": [], "case": [], "gender": [],
    "number": [], "person": [], "otherCategories": {},
    "confidence": 0.0
  },
  "morphologicalProfile": {
    "nouns": {
      "genderSystem": "none / 2 genders / noun classes (description)",
      "caseSystem": [
        {"name": "Nominative", "function": "subject", "exampleSuffix": "-Ø"},
        {"name": "Accusative", "function": "direct object", "exampleSuffix": "-ı/-i/-u/-ü"}
      ],
      "numberMarking": "how plural is formed",
      "definiteness": "articles or marking strategy"
    },
    "verbs": {
      "tenseAspectMood": "how TAM is encoded (suffixes/auxiliaries/particles)",
      "agreement": "with subject (person+number), object, etc.",
      "negationStrategy": "particle / suffix / prefix / auxiliary",
      "irregulars": [
        {"lemma": "be",   "forms": "key forms — present, past"},
        {"lemma": "have", "forms": "..."},
        {"lemma": "go",   "forms": "..."},
        {"lemma": "come", "forms": "..."},
        {"lemma": "do",   "forms": "..."},
        {"lemma": "say",  "forms": "..."}
      ]
    },
    "adjectives": {
      "agreesWith": ["gender","case","number"],
      "position": "pre-nominal | post-nominal"
    },
    "obligatoryMorphology": [
      "evidentiality marker on every past-tense verb",
      "classifier between numeral and noun"
    ]
  },
  "syntacticProfile": {
    "questionFormation": "particle/inversion/intonation (describe)",
    "negationPosition": "before verb / after verb / circumfix",
    "relativeClauseStrategy": "participial / gapping / pronoun",
    "pragmaticFlexibility": "rigid / topic-prominent / free"
  },
  "syntacticFeatures": {
    "features": ["key syntactic features"],
    "confidence": 0.0
  },
  "coreVocabulary": {
    "greetings": [{"word": "", "translation": "", "transcription": ""}],
    "numbers":  [{"word": "", "translation": ""}],
    "commonVerbs": [{"word": "", "translation": ""}],
    "pronouns": [{"word": "", "translation": ""}],
    "confidence": 0.0
  },
  "functionalWords": {
    "prepositions": [], "conjunctions": [], "particles": [],
    "confidence": 0.0
  },
  "wordFormationPatterns": {
    "patterns": ["description of common patterns"],
    "confidence": 0.0
  },
  "generationRisks": [
    {"risk": "SVO calque from English", "mitigation": "enforce SOV: verb must be sentence-final"},
    {"risk": "missing accusative on direct object", "mitigation": "every patient-noun gets -ı/-i/-u/-ü"},
    {"risk": "wrong vowel harmony in suffix", "mitigation": "pick harmony class from last stem vowel before suffixing"},
    {"risk": "...", "mitigation": "..."},
    {"risk": "...", "mitigation": "..."}
  ],
  "learningRecommendations": {
    "sequence": ["ordered topics"],
    "commonDifficulties": ["..."],
    "typicalMistakes": ["..."],
    "estimatedDifficulty": "A1-C2 for typical Russian-speaking learner",
    "confidence": 0.0
  },
  "culturalContext": {
    "formalityLevels": [], "addressForms": [], "politenessMarkers": [],
    "culturalSensitivities": [], "taboos": [],
    "confidence": 0.0
  },
  "overallConfidence": 0.0,
  "uncertainAreas": ["field names you set to null"],
  "dataLimitations": "explanation of any limitations"
}

IMPORTANT:
- "generationRisks" MUST contain exactly the top 5 error types for THIS language.
- "morphologicalProfile.verbs.irregulars" MUST cover be/have/go/come/do/say
  (use null forms array only if the language genuinely lacks the concept).
- Respond ONLY with the JSON object. No markdown, no commentary.`;
        break;

      default:
        throw new Error(`Unknown mode: ${mode}`);
    }

    console.log(`Processing ${mode} request for language analysis`);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.3, // Lower temperature for more consistent, factual responses
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("Empty response from AI");
    }

    // Parse JSON from response
    let result;
    try {
      // Clean potential markdown formatting
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, content];
      const jsonStr = jsonMatch[1].trim();
      result = JSON.parse(jsonStr);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse language analysis response");
    }

    console.log(`Successfully completed ${mode} analysis`);

    // ── Auto-persist the Language Analysis Block ───────────────────────────
    // Previously a profile was only stored when the user walked the whole
    // manual detection wizard, so most courses ended up with no knowledge
    // base at all. Now every successful analysis is saved immediately.
    let savedProfileId: string | null = null;
    if (mode === "analyze") {
      try {
        savedProfileId = await persistLanguageProfile(supabase, result, user.id, {
          courseId,
          moduleId,
        });
      } catch (persistError) {
        console.error("Failed to persist language profile:", persistError);
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      mode,
      data: result,
      languageProfileId: savedProfileId,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });


  } catch (error) {
    console.error("Error in analyze-language function:", error);
    
    if (error instanceof z.ZodError) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: error.errors }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
