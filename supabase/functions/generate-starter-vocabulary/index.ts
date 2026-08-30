import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { buildFullContract, resolveLanguageProfile } from "../_shared/grammarContract.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const bodySchema = z.object({
  targetLanguage: z.string().min(1).max(100),
  targetLanguageCode: z.string().max(20).nullable().optional(),
  level: z.string().max(10).default("A1"),
  ageGroup: z.string().max(20).nullable().optional(),
  topics: z.array(z.string().max(50)).max(20).default([]),
  goals: z.array(z.string().max(50)).max(20).default([]),
  wordCount: z.number().int().min(10).max(30).default(15),
});

// Canonical topic → concrete vocabulary themes used for word selection.
const TOPIC_THEMES: Record<string, string[]> = {
  travel: ["самолёт и аэропорт", "отель", "такси и транспорт", "кафе", "город"],
  daily: ["приветствия", "знакомство", "покупки", "время и дни", "погода"],
  family: ["дом", "родители", "дети", "родственники", "праздники"],
  work: ["профессии", "офис", "встречи", "телефонный разговор", "документы"],
  study: ["учёба", "аудитория", "расписание", "экзамены", "книги"],
  school: ["школа", "уроки", "школьные предметы", "друзья", "перемена"],
  media: ["кино", "музыка", "книги", "мультфильмы", "интернет"],
  development: ["цвета", "числа", "животные", "тело", "еда"],
  heritage: ["семья и род", "традиции", "родная еда", "праздники", "природа"],
  curiosity: ["приветствия", "простые фразы", "еда", "числа", "цвета"],
};

const AGE_TONE: Record<string, string> = {
  "4-6": "очень простые, конкретные, легко представимые слова (предметы, животные, еда)",
  "7-10": "простые повседневные слова из мира ребёнка (школа, игры, семья)",
  "11-14": "повседневные слова подростка (школа, друзья, увлечения)",
  "15-18": "повседневные слова подростка и первые социальные ситуации",
  adult: "повседневные слова взрослого человека",
};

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

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rateLimitResponse = await checkRateLimit(user.id, "generate-starter-vocabulary", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parsed.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const input = parsed.data;

    // Ground generation in the verified Language Analysis Block.
    const { profile: langProfile, profileId, source: profileSource } = await resolveLanguageProfile({
      code: input.targetLanguageCode ?? null,
      name: input.targetLanguage,
    });
    const profileContext = await buildFullContract(langProfile);

    const themes = Array.from(
      new Set(input.topics.flatMap((t) => TOPIC_THEMES[t] ?? [])),
    );
    const themeList = themes.length ? themes : TOPIC_THEMES.daily;
    const tone = AGE_TONE[input.ageGroup ?? "adult"] ?? AGE_TONE.adult;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const userPrompt = `Подбери стартовый словарь для изучающего язык.

ЯЗЫК: ${input.targetLanguage}
УРОВЕНЬ CEFR: ${input.level}
АУДИТОРИЯ: ${tone}
ТЕМЫ (используй только их): ${themeList.join(", ")}
КОЛИЧЕСТВО СЛОВ: ровно ${input.wordCount}
${profileContext}

ТРЕБОВАНИЯ:
- Только высокочастотные слова начального уровня, никаких редких форм.
- Слова в начальной (словарной) форме, без склонения.
- Перевод — на русский язык.
- Пример предложения — короткий, грамматически верный, лексика уровня ${input.level}.
- Не выдумывай слова: если сомневаешься в форме, выбери более простое и надёжное слово.

Верни СТРОГО JSON:
{
  "title": "Короткое название стартового модуля",
  "description": "Одно предложение о том, чему научит модуль",
  "words": [
    {
      "word": "слово на изучаемом языке",
      "translation": "перевод на русский",
      "transcription": "транскрипция или null",
      "example_sentence": "короткий пример на изучаемом языке",
      "example_translation": "перевод примера на русский"
    }
  ]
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
          {
            role: "system",
            content:
              "Ты методист-лингвист. Ты подбираешь лексику строго по уровню и темам, не выдумываешь слова и всегда возвращаешь валидный JSON без пояснений.",
          },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Превышен лимит запросов, попробуйте позже" }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Недостаточно кредитов AI" }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await response.text();
      console.error("AI gateway error:", response.status, errText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content: string = data.choices?.[0]?.message?.content ?? "";
    const clean = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const start = clean.indexOf("{");
    const end = clean.lastIndexOf("}");

    let result: { title?: string; description?: string; words?: unknown[] };
    try {
      result = JSON.parse(start >= 0 && end > start ? clean.slice(start, end + 1) : clean);
    } catch (e) {
      console.error("Starter vocabulary JSON parse failed:", e, clean.slice(0, 300));
      throw new Error("Модель вернула некорректный JSON");
    }

    const words = (result.words || [])
      .filter((w): w is Record<string, string> =>
        Boolean(w && typeof w === "object" && (w as Record<string, string>).word && (w as Record<string, string>).translation)
      )
      .slice(0, input.wordCount)
      .map((w) => ({
        word: String(w.word).trim(),
        translation: String(w.translation).trim(),
        transcription: w.transcription ? String(w.transcription).trim() : null,
        example_sentence: w.example_sentence ? String(w.example_sentence).trim() : null,
        example_translation: w.example_translation ? String(w.example_translation).trim() : null,
      }));

    return new Response(
      JSON.stringify({
        title: result.title || `Стартовый модуль — ${input.targetLanguage}`,
        description: result.description || null,
        words,
        languageProfileId: profileId,
        profileUsed: !!profileId,
        profileSource,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("generate-starter-vocabulary error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
