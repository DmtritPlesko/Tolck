import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const searchSchema = z.object({
  language: z.string().min(1, "Language is required"),
  level: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).optional().default("A1"),
  interests: z.string().optional().default(""),
  contentType: z.enum(["all", "stories", "audio", "video"]).optional().default("all"),
  nativeLanguage: z.string().optional().default("ru"),
});

interface MaterialResult {
  title: string;
  description: string;
  url: string;
  type: "text" | "audio" | "video";
  source: string;
  level?: string;
  language?: string;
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
    const rateLimitResponse = await checkRateLimit(user.id, "search-materials", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const rawBody = await req.json();
    const validationResult = searchSchema.safeParse(rawBody);
    if (!validationResult.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { language, level, interests, contentType, nativeLanguage } = validationResult.data;

    const FIRECRAWL_API_KEY = Deno.env.get('FIRECRAWL_API_KEY');
    if (!FIRECRAWL_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'Search service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Phase 1: запрос с уровнем + темой
    const phase1Queries = buildSearchQueries(language, level, interests, contentType, nativeLanguage, false);
    console.log(`[Phase 1] Searching ${language}, level ${level}, interests: "${interests}", type: ${contentType} — ${phase1Queries.length} queries`);

    let rankedMaterials = await runSearch(phase1Queries, FIRECRAWL_API_KEY, nativeLanguage, language, level, interests);
    let usedFallback = false;

    // Phase 2: fallback — только язык + тема, без уровня
    if (rankedMaterials.length === 0) {
      const phase2Queries = buildSearchQueries(language, level, interests, contentType, nativeLanguage, true);
      console.log(`[Phase 2 fallback] No results in phase 1, retrying without level — ${phase2Queries.length} queries`);
      rankedMaterials = await runSearch(phase2Queries, FIRECRAWL_API_KEY, nativeLanguage, language, level, interests);
      usedFallback = true;
    }

    console.log(`Found ${rankedMaterials.length} materials (ranked, fallback=${usedFallback})`);

    return new Response(
      JSON.stringify({
        materials: rankedMaterials,
        query: { language, level, interests, contentType },
        usedFallback,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Search error:', error);
    return new Response(
      JSON.stringify({ error: "Search service error" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function runSearch(
  queries: { query: string; type: "text" | "audio" | "video" }[],
  apiKey: string,
  nativeLanguage: string,
  language: string,
  level: string,
  interests: string
): Promise<MaterialResult[]> {
  const searchResults = await Promise.allSettled(
    queries.map(async ({ query, type }) => {
      const response = await fetch('https://api.firecrawl.dev/v1/search', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          limit: 5,
          lang: nativeLanguage === "ru" ? "ru" : "en",
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error(`Firecrawl search error for "${query}":`, response.status, errText);
        return { type, results: [] };
      }

      const data = await response.json();
      return { type, results: data.data || [] };
    })
  );

  const materials: MaterialResult[] = [];
  for (const result of searchResults) {
    if (result.status !== "fulfilled") continue;
    const { type, results } = result.value;

    for (const item of results) {
      if (!item.url || !item.title) continue;

      let finalType = type;
      if (item.url.includes("youtube.com") || item.url.includes("youtu.be")) {
        finalType = "video";
      } else if (item.url.includes("spotify.com") || item.url.includes("podcast") || item.url.match(/\.(mp3|ogg|wav)$/i)) {
        finalType = "audio";
      }

      materials.push({
        title: item.title?.slice(0, 200) || "Без названия",
        description: (item.description || item.markdown?.slice(0, 300) || "").slice(0, 300),
        url: item.url,
        type: finalType,
        source: new URL(item.url).hostname.replace("www.", ""),
        level,
        language,
      });
    }
  }

  const unique = materials.filter((m, i, arr) => arr.findIndex(x => x.url === m.url) === i);
  return unique
    .map((m) => ({ m, score: scoreResult(m, language, level, interests) }))
    .sort((a, b) => b.score - a.score)
    .map(({ m }) => m);
}

function getLevelDescription(level: string): string {
  switch (level) {
    case "A1": return "beginner elementary";
    case "A2": return "pre-intermediate";
    case "B1": return "intermediate";
    case "B2": return "upper-intermediate";
    case "C1": return "advanced";
    case "C2": return "proficiency native";
    default: return "beginner";
  }
}

function buildSearchQueries(
  language: string,
  level: string,
  interests: string,
  contentType: string,
  _nativeLanguage: string,
  fallback: boolean = false
): { query: string; type: "text" | "audio" | "video" }[] {
  const queries: { query: string; type: "text" | "audio" | "video" }[] = [];
  const levelDesc = getLevelDescription(level);
  const langLower = language.toLowerCase();

  const interestFocus = interests?.trim() ? interests.trim() : "everyday life";

  const nativeLanguageNames: Record<string, string[]> = {
    "chechen":        ["чеченские", "нохчийн"],
    "tatar":          ["татарские", "татар теле"],
    "crimean tatar":  ["крымскотатарские", "qırımtatar"],
    "kazakh":         ["казахские", "қазақша"],
    "bashkir":        ["башкирские", "башҡортса"],
    "uzbek":          ["узбекские", "o'zbekcha"],
    "azerbaijani":    ["азербайджанские", "azərbaycanca"],
    "armenian":       ["армянские", "հայերեն"],
    "georgian":       ["грузинские", "ქართულად"],
    "finnish":        ["финские", "suomeksi", "suomi"],
    "japanese":       ["японские", "日本語"],
    "arabic":         ["арабские", "بالعربية"],
    "french":         ["французские", "en français"],
    "german":         ["немецкие", "auf Deutsch"],
    "spanish":        ["испанские", "en español"],
    "kyrgyz":         ["кыргызские", "кыргызча"],
    "turkish":        ["турецкие", "türkçe"],
    "ukrainian":      ["украинские", "українською"],
  };

  const nativeNames = nativeLanguageNames[langLower] || [];

  // ── ТЕКСТ ──────────────────────────────────────────────────────────────
  if (contentType === "all" || contentType === "stories") {
    if (fallback) {
      queries.push({ query: `${language} text ${interestFocus}`, type: "text" });
      if (nativeNames.length > 0) {
        queries.push({ query: `${nativeNames[0]} текст ${interestFocus}`, type: "text" });
      }
    } else {
      queries.push({
        query: `${language} reading text about ${interestFocus} for ${levelDesc} learners`,
        type: "text",
      });
      queries.push({
        query: `${language} graded reader story ${interestFocus} ${level} CEFR`,
        type: "text",
      });
      if (nativeNames.length > 0) {
        queries.push({
          query: `${nativeNames[0]} текст рассказ про ${interestFocus} для начинающих`,
          type: "text",
        });
      }
    }
  }

  // ── АУДИО ──────────────────────────────────────────────────────────────
  if (contentType === "all" || contentType === "audio") {
    if (fallback) {
      queries.push({ query: `${language} podcast ${interestFocus}`, type: "audio" });
      if (nativeNames.length > 0) {
        queries.push({ query: `${nativeNames[0]} подкаст ${interestFocus}`, type: "audio" });
      }
    } else {
      queries.push({
        query: `${language} podcast audio about ${interestFocus} ${levelDesc} language learners`,
        type: "audio",
      });
      queries.push({
        query: `${language} slow audio story ${interestFocus} comprehensible input ${level}`,
        type: "audio",
      });
      if (nativeNames.length > 0) {
        queries.push({
          query: `${nativeNames[0]} подкаст аудио про ${interestFocus} изучение языка`,
          type: "audio",
        });
      }
    }
  }

  // ── ВИДЕО ──────────────────────────────────────────────────────────────
  if (contentType === "all" || contentType === "video") {
    if (fallback) {
      queries.push({ query: `${language} video ${interestFocus} site:youtube.com`, type: "video" });
      if (nativeNames.length > 0) {
        queries.push({
          query: `${nativeNames[0]} видео ${interestFocus} site:youtube.com OR site:rutube.ru`,
          type: "video",
        });
      }
    } else {
      queries.push({
        query: `${language} YouTube video about ${interestFocus} for beginners ${levelDesc} site:youtube.com`,
        type: "video",
      });
      queries.push({
        query: `learn ${language} ${interestFocus} vocabulary story video ${level}`,
        type: "video",
      });
      if (nativeNames.length > 0) {
        queries.push({
          query: `${nativeNames[0]} видео про ${interestFocus} для изучающих site:youtube.com OR site:rutube.ru`,
          type: "video",
        });
      }
    }
  }

  return queries;
}

function scoreResult(
  m: MaterialResult,
  language: string,
  level: string,
  interests: string
): number {
  let score = 0;
  const titleLower = m.title.toLowerCase();
  const descLower = m.description.toLowerCase();
  const langLower = language.toLowerCase();
  const interestTokens = interests.toLowerCase().split(/[\s,]+/).filter(Boolean);

  if (titleLower.includes(langLower)) score += 20;
  if (descLower.includes(langLower)) score += 10;

  if (titleLower.includes(level.toLowerCase())) score += 15;
  if (descLower.includes(level.toLowerCase())) score += 7;

  for (const token of interestTokens) {
    if (titleLower.includes(token)) score += 12;
    if (descLower.includes(token)) score += 6;
  }

  const trustedSources = ["youtube.com", "music.yandex.ru", "soundcloud.com", "wikisource.org", "fluencydrop.com", "rutube.ru", "podster.fm", "castbox.fm"];
  if (trustedSources.some((s) => m.source.includes(s))) score += 10;

  const commercialSources = ["amazon.com", "ozon.ru", "litres.ru", "aliexpress.com", "wildberries.ru"];
  if (commercialSources.some((s) => m.source.includes(s))) score -= 15;

  return score;
}
