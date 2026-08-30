import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Language profile schema for context
const languageProfileSchema = z.object({
  language_name: z.string(),
  language_code: z.string(),
  language_family: z.string().nullable().optional(),
  morphological_type: z.string().nullable().optional(),
  word_order: z.string().nullable().optional(),
  writing_system: z.string().nullable().optional(),
  grammatical_categories: z.any().nullable().optional(),
  phonetic_system: z.any().nullable().optional(),
  core_vocabulary: z.any().nullable().optional(),
  cultural_context: z.any().nullable().optional(),
  learning_sequence: z.array(z.string()).nullable().optional(),
  common_difficulties: z.array(z.string()).nullable().optional(),
  typical_mistakes: z.array(z.string()).nullable().optional(),
}).optional();

// Input validation schema
const preferencesSchema = z.object({
  useBaseForm: z.boolean().optional(),
  extractAllWords: z.boolean().optional(),
  filterByDifficulty: z.boolean().optional(),
  difficultyLevels: z.array(z.string().max(10)).max(6).optional(),
  filterByPartOfSpeech: z.boolean().optional(),
  partsOfSpeech: z.array(z.string().max(50)).max(10).optional(),
  customPartOfSpeech: z.string().max(100).optional(),
  specialWishes: z.string().max(1000).optional(),
}).optional();

const analyzeTextSchema = z.object({
  text: z.string().min(1, "Text is required").max(100000, "Text too long (max 100,000 characters)"),
  preferences: preferencesSchema,
  languageProfile: languageProfileSchema,
  translationLanguage: z.string().max(50).optional(),
});

// Build dynamic system prompt based on preferences and language profile
function buildSystemPrompt(
  preferences: z.infer<typeof preferencesSchema>,
  languageProfile?: z.infer<typeof languageProfileSchema>,
  translationLanguage?: string
): string {
  let basePrompt = `You are a linguistic analyzer for a language learning app. Analyze the provided text and extract vocabulary with detailed information.`;

  // Add language profile context for better accuracy
  if (languageProfile) {
    basePrompt += `

IMPORTANT: You are analyzing text in ${languageProfile.language_name} (${languageProfile.language_code}).

LANGUAGE KNOWLEDGE BASE (use this to avoid errors):
- Language family: ${languageProfile.language_family || "unknown"}
- Morphological type: ${languageProfile.morphological_type || "unknown"}
- Word order: ${languageProfile.word_order || "unknown"}
- Writing system: ${languageProfile.writing_system || "unknown"}`;

    if (languageProfile.grammatical_categories) {
      basePrompt += `
- Grammatical categories: ${JSON.stringify(languageProfile.grammatical_categories)}`;
    }

    if (languageProfile.common_difficulties?.length) {
      basePrompt += `
- Common learning difficulties: ${languageProfile.common_difficulties.join(", ")}`;
    }

    if (languageProfile.typical_mistakes?.length) {
      basePrompt += `
- Typical learner mistakes to watch for: ${languageProfile.typical_mistakes.join(", ")}`;
    }

    basePrompt += `

CRITICAL ANTI-HALLUCINATION RULES:
1. This is ${languageProfile.language_name} text - do NOT confuse it with related languages
2. Use the morphological type (${languageProfile.morphological_type || "unknown"}) to correctly identify word forms
3. If unsure about a word, mark it as "uncertain" rather than guessing
4. Translations must be accurate for this specific language variant`;
  }

  const transLang = translationLanguage || "Russian";

  basePrompt += `

Return a JSON object with this structure:
{
  "detected_language": "${languageProfile?.language_code || "language code"}",
  "language_name": "${languageProfile?.language_name || "full language name"}",
  "topic": "main topic/theme of the text, written in ${transLang} (e.g. for Russian: 'Путешествия', 'Еда', 'Работа')",
  "difficulty_level": "A1, A2, B1, B2, C1 or C2",
  "words": [
    {
      "word": "the word",
      "translation": "${transLang} translation",
      "transcription": "phonetic transcription",
      "part_of_speech": "noun/verb/adjective/adverb/etc.",
      "difficulty": "A1/A2/B1/B2/C1/C2",
      "example_sentence": "example from text or generated",
      "example_translation": "${transLang} translation of example"
    }
  ]
}`;

  const instructions: string[] = [];

  // Word form preference
  if (preferences?.useBaseForm) {
    instructions.push("IMPORTANT: Always write words in their base/dictionary form (infinitive for verbs, singular nominative for nouns, etc.).");
  } else {
    instructions.push("Write words exactly as they appear in the text.");
  }

  // Extraction scope - CRITICAL: extractAllWords takes priority
  if (preferences?.extractAllWords === true) {
    instructions.push("CRITICAL INSTRUCTION: You MUST extract EVERY SINGLE unique word from the text. Do not limit, do not filter, do not skip any word. Include all words: nouns, verbs, adjectives, adverbs, pronouns, prepositions, conjunctions, articles, particles, interjections - EVERYTHING. No exceptions. Return the complete vocabulary list.");
  } else {
    // Difficulty filter - only apply if NOT extracting all words
    if (preferences?.filterByDifficulty && preferences?.difficultyLevels?.length) {
      const levels = preferences.difficultyLevels.join(", ");
      instructions.push(`Only extract words of these difficulty levels: ${levels}. Ignore words of other levels.`);
    }
    
    // Default extraction count - only if NOT extracting all words
    instructions.push("Extract 10-50 most important/useful words for language learning. Focus on vocabulary that would be valuable for learners.");
  }

  // Part of speech filter - only if NOT extracting all words
  if (!preferences?.extractAllWords && preferences?.filterByPartOfSpeech && preferences?.partsOfSpeech?.length) {
    const posMap: Record<string, string> = {
      noun: "nouns (существительные)",
      verb: "verbs (глаголы)",
      adjective: "adjectives (прилагательные)",
      adverb: "adverbs (наречия)",
      pronoun: "pronouns (местоимения)",
      preposition: "prepositions (предлоги)",
      conjunction: "conjunctions (союзы)",
    };

    const selectedParts = preferences.partsOfSpeech
      .filter((p: string) => p !== "custom")
      .map((p: string) => posMap[p] || p);

    if (preferences.partsOfSpeech.includes("custom") && preferences.customPartOfSpeech) {
      selectedParts.push(preferences.customPartOfSpeech);
    }

    if (selectedParts.length > 0) {
      instructions.push(`Only extract words that are: ${selectedParts.join(", ")}. Ignore other parts of speech.`);
    }
  }

  // Special wishes
  if (preferences?.specialWishes?.trim()) {
    instructions.push(`Special instructions from user: "${preferences.specialWishes.trim()}"`);
  }

  instructions.push("Always respond with valid JSON only, no markdown.");

  return `${basePrompt}\n\n${instructions.join("\n")}`;
}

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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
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
    const rateLimitResponse = await checkRateLimit(user.id, "analyze-text", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    // Parse and validate input
    const rawBody = await req.json();
    
    const validationResult = analyzeTextSchema.safeParse(rawBody);
    if (!validationResult.success) {
      console.log("Validation error:", validationResult.error.errors);
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { text, preferences, languageProfile, translationLanguage } = validationResult.data;

    // Check for prompt injection in user-supplied text
    const textsToCheck = [text, preferences?.specialWishes].filter(Boolean) as string[];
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

    console.log("Analyzing text, length:", text.length, "with language profile:", languageProfile?.language_name || "none", "extractAllWords:", preferences?.extractAllWords);

    const systemPrompt = buildSystemPrompt(preferences, languageProfile, translationLanguage);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          {
            role: "user",
            content: `Analyze this text and extract vocabulary:\n\n${text}`
          }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI API error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required. Please add credits." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error("No content in AI response");
    }

    console.log("AI response received, parsing...");

    // Parse the JSON response
    let analysis;
    try {
      // Clean the response - remove markdown code blocks if present
      let cleanContent = content.trim();
      if (cleanContent.startsWith('```json')) {
        cleanContent = cleanContent.slice(7);
      }
      if (cleanContent.startsWith('```')) {
        cleanContent = cleanContent.slice(3);
      }
      if (cleanContent.endsWith('```')) {
        cleanContent = cleanContent.slice(0, -3);
      }
      analysis = JSON.parse(cleanContent.trim());
    } catch (parseError) {
      console.error("JSON parse error:", parseError);
      throw new Error("Failed to parse AI response as JSON");
    }

    console.log("Analysis complete, words extracted:", analysis.words?.length || 0);

    return new Response(
      JSON.stringify(analysis),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Error in analyze-text:", error);
    return new Response(
      JSON.stringify({ error: "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
