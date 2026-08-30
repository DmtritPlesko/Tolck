import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface RequestBody {
  languageName: string;
  languageCode: string;
  languageFamily?: string | null;
  culturalContext?: Record<string, unknown> | null;
  culturalNotes?: string | null;
  morphologicalType?: string | null;
  wordOrder?: string | null;
  writingSystem?: string | null;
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
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !authUser) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = authUser.id;

    // Rate limiting
    const rateLimitResponse = await checkRateLimit(userId, "generate-cultural-fact", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const body: RequestBody = await req.json();
    const { 
      languageName, 
      languageCode, 
      languageFamily, 
      culturalContext,
      culturalNotes,
      morphologicalType,
      wordOrder,
      writingSystem 
    } = body;

    if (!languageName || !languageCode) {
      return new Response(
        JSON.stringify({ error: "Language name and code are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check for prompt injection
    const textsToCheck = [languageName, culturalNotes].filter(Boolean) as string[];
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

    // Build context for the AI
    const contextParts: string[] = [];
    if (languageFamily) contextParts.push(`Language family: ${languageFamily}`);
    if (morphologicalType) contextParts.push(`Morphological type: ${morphologicalType}`);
    if (wordOrder) contextParts.push(`Word order: ${wordOrder}`);
    if (writingSystem) contextParts.push(`Writing system: ${writingSystem}`);
    if (culturalNotes) contextParts.push(`Cultural notes: ${culturalNotes}`);
    if (culturalContext) {
      contextParts.push(`Cultural context: ${JSON.stringify(culturalContext)}`);
    }

    const contextInfo = contextParts.length > 0 
      ? `\n\nAvailable linguistic/cultural information:\n${contextParts.join("\n")}`
      : "";

    const factTypes = ["food", "holiday", "geography", "traditions", "history", "music", "linguistic"];
    const randomType = factTypes[Math.floor(Math.random() * factTypes.length)];

    const systemPrompt = `You are an expert in world cultures, languages, and traditions.
Your task is to generate one fascinating, educational fact about a language and its people.

IMPORTANT RULES:
1. The fact must be accurate, verifiable and culturally respectful
2. It should be inspiring and create curiosity about the culture
3. Keep it concise (2-3 sentences, max 200 characters in Russian)
4. Write in Russian
5. Focus on the requested category: ${randomType}
6. Do NOT make up facts - only share well-known cultural information
7. Make it engaging and memorable

Fact categories:
- food: traditional dishes, ingredients, eating customs, famous recipes, food-related traditions
- holiday: national holidays, festivals, celebrations, seasonal traditions, religious observances
- geography: regions where the language is spoken, landscapes, famous places, natural features
- traditions: customs, etiquette, family traditions, social norms, ceremonial practices
- history: historical events, famous figures, language evolution, cultural milestones
- music: traditional music, instruments, folk songs, dance, visual arts, crafts
- linguistic: unique language features, interesting grammar, etymology, proverbs, idioms`;

    const userPrompt = `Generate one ${randomType} fact about the culture and people who speak ${languageName} (code: ${languageCode}).${contextInfo}

Make it interesting and educational. Focus on lesser-known but fascinating aspects of the culture.

Return ONLY valid JSON in this format:
{
  "type": "${randomType}",
  "fact": "Your fascinating fact in Russian here",
  "source": "Optional source or null"
}`;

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
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      if (response.status === 429 || response.status === 402) {
        // Return fallback fact when rate limited or credits exhausted
        console.log(`AI Gateway returned ${response.status}, using fallback fact`);
        return new Response(
          JSON.stringify({
            type: "cultural",
            fact: `${languageName} — это уникальный язык с богатой историей и культурой. Изучение языков расширяет кругозор и открывает новые возможности для общения.`,
            source: null,
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    // Parse the JSON response
    let factData;
    try {
      // Clean up the response (remove markdown code blocks if present)
      const cleanedContent = content
        .replace(/```json\s*/g, "")
        .replace(/```\s*/g, "")
        .trim();
      factData = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      // Return a fallback response
      factData = {
        type: randomType,
        fact: `Изучение ${languageName} открывает двери в уникальную культуру и традиции народа.`,
        source: null,
      };
    }

    return new Response(JSON.stringify(factData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating cultural fact:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        type: "cultural",
        fact: "Каждый язык — это уникальное окно в культуру и мышление народа.",
        source: null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});