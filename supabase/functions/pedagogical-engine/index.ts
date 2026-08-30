// Pedagogical Engine
// Принимает контекст урока → возвращает методическую спецификацию мини-курса.
// Работает как отдельный "методист": не генерирует контент, а решает
// какой контент должен быть сгенерирован (структура, типы упражнений,
// прогрессия, распределение слов, культурные заметки).

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const AGE_GROUPS = ["4-6", "7-10", "11-14", "15-18", "adult"] as const;

const engineRequestSchema = z.object({
  targetLanguage: z.string().min(2).max(100),
  nativeLanguage: z.string().max(100).optional().default("русский"),
  learnerLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]),
  learnerAge: z.enum(AGE_GROUPS).optional().default("adult"),
  lessonCount: z.number().int().min(1).max(10),
  wordCount: z.number().int().min(1).max(200),
  focusSkill: z.enum(["vocabulary", "grammar", "mixed"]).optional().default("vocabulary"),
  targetSkills: z.array(z.string()).optional().default(["Vocabulary"]),
  sampleWords: z
    .array(z.object({ word: z.string(), translation: z.string() }))
    .max(30)
    .optional()
    .default([]),
  communicativeGoal: z.string().max(500).optional(),
});

const AVAILABLE_EXERCISES = [
  { type: "flashcards", stage: "language", label: "Карточки (форма↔значение)" },
  { type: "match_pairs", stage: "language", label: "Найди пару (игра)" },
  { type: "match_arrows", stage: "language", label: "Соедини стрелками" },
  { type: "missing_letters", stage: "semi-communicative", label: "Вставь буквы" },
  { type: "quiz", stage: "semi-communicative", label: "Тест с вариантами" },
  { type: "sorting", stage: "semi-communicative", label: "Сортировка по категориям" },
  { type: "fill_blanks", stage: "semi-communicative", label: "Заполни пропуски" },
  { type: "word_order", stage: "communicative", label: "Составь предложение" },
  { type: "translation", stage: "communicative", label: "Перевод" },
  { type: "blaster", stage: "communicative", label: "Бластер (игра)" },
  { type: "tictactoe", stage: "communicative", label: "Крестики-нолики (игра, ≥9 пар)" },
  { type: "plane", stage: "communicative", label: "Самолёт (игра)" },
];

function ageProfile(age: string) {
  switch (age) {
    case "4-6":
      return {
        gameRatio: 0.7,
        allowedTypes: ["flashcards", "match_pairs", "match_arrows"],
        matchArrowsMaxPairs: 4,
        instructionsTone: "Очень короткие инструкции, максимально просто. Персонажи, животные, цвета.",
        allowSelfInput: false,
      };
    case "7-10":
      return {
        gameRatio: 0.55,
        allowedTypes: [
          "flashcards",
          "match_pairs",
          "match_arrows",
          "missing_letters",
          "word_order",
          "quiz",
          "blaster",
          "plane",
        ],
        fillBlanksMode: "choice_only",
        instructionsTone: "Игровой сюжет, истории, приключения, достижения.",
        allowSelfInput: false,
      };
    case "11-14":
      return {
        gameRatio: 0.4,
        allowedTypes: AVAILABLE_EXERCISES.map((e) => e.type),
        instructionsTone: "Темы: друзья, школа, музыка, технологии, спорт.",
        allowSelfInput: true,
      };
    case "15-18":
      return {
        gameRatio: 0.3,
        allowedTypes: AVAILABLE_EXERCISES.map((e) => e.type),
        instructionsTone: "Темы: образование, культура, интернет, общество.",
        allowSelfInput: true,
      };
    default:
      return {
        gameRatio: 0.25,
        allowedTypes: AVAILABLE_EXERCISES.map((e) => e.type),
        instructionsTone: "Практичный тон: работа, путешествия, документы, повседневная жизнь.",
        allowSelfInput: true,
      };
  }
}

function levelProfile(level: string) {
  const map: Record<string, { maxNewWordsPerLesson: number; sentenceLen: string; grammar: string }> = {
    A1: { maxNewWordsPerLesson: 5, sentenceLen: "3-5 слов", grammar: "настоящее время, простые SVO" },
    A2: { maxNewWordsPerLesson: 7, sentenceLen: "4-7 слов", grammar: "+ прошедшее, планы, сравнение" },
    B1: { maxNewWordsPerLesson: 10, sentenceLen: "6-10 слов", grammar: "+ причинно-следственные, мнение" },
    B2: { maxNewWordsPerLesson: 12, sentenceLen: "8-14 слов", grammar: "+ пассив, фразовые глаголы" },
    C1: { maxNewWordsPerLesson: 15, sentenceLen: "естественная длина", grammar: "все конструкции + идиомы" },
    C2: { maxNewWordsPerLesson: 20, sentenceLen: "естественная длина", grammar: "свободное владение" },
  };
  return map[level] || map.A1;
}

const ENGINE_SYSTEM_PROMPT = `Ты — Pedagogical Engine приложения «Толкъ».
Ты не генерируешь упражнения. Ты принимаешь методические решения так же, как опытный преподаватель иностранных языков.

Твоя задача — на основе контекста построить внутреннюю модель мини-курса:
- какие ЦЕЛИ у каждого урока
- как распределить слова (new_words / review_words) для интервального повторения
- КАКИЕ типы упражнений использовать в каком порядке (с обоснованием)
- какая коммуникативная ситуация моделируется
- какие типичные ошибки ожидать
- какие культурные особенности учесть

СТРОГО соблюдай принципы: посильность, постепенность, коммуникативность, осмысленность, вариативность, интервальное повторение.

Прогрессия внутри урока обязательна:
1) 4-5 упражнений на форму+значение (language stage: flashcards, match_pairs, match_arrows, missing_letters, quiz)
2) Затем условно-речевые (semi-communicative: fill_blanks, sorting, quiz)
3) В конце — речевые/игровые (communicative: word_order, translation, blaster, tictactoe, plane)

НЕ повторяй один тип упражнения более двух раз подряд.
Учитывай возраст: для детей — больше игр, короче инструкции.
Учитывай уровень CEFR: жёстко соблюдай лимит новых слов и сложность контекста.

Отвечай ТОЛЬКО валидным JSON, без markdown, без комментариев.`;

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
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rl = await checkRateLimit(userData.user.id, "pedagogical-engine", corsHeaders);
    if (rl) return rl;

    const raw = await req.json();
    const parsed = engineRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parsed.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const input = parsed.data;
    const ageProf = ageProfile(input.learnerAge);
    const levelProf = levelProfile(input.learnerLevel);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const allowedExercises = AVAILABLE_EXERCISES.filter((e) => ageProf.allowedTypes.includes(e.type));

    const userPrompt = `Построй методическую спецификацию мини-курса.

КОНТЕКСТ УЧЕНИКА:
- Целевой язык: ${input.targetLanguage}
- Родной язык: ${input.nativeLanguage}
- Уровень CEFR: ${input.learnerLevel} (макс. ${levelProf.maxNewWordsPerLesson} новых слов/урок, предложения ${levelProf.sentenceLen}, грамматика: ${levelProf.grammar})
- Возраст: ${input.learnerAge} (${ageProf.instructionsTone})
- Фокус: ${input.focusSkill}
- Целевые навыки: ${input.targetSkills.join(", ")}
${input.communicativeGoal ? `- Коммуникативная цель: ${input.communicativeGoal}` : ""}

ПАРАМЕТРЫ КУРСА:
- Количество уроков: ${input.lessonCount}
- Всего слов на распределение: ${input.wordCount}

ДОСТУПНЫЕ ТИПЫ УПРАЖНЕНИЙ (для этого возраста):
${allowedExercises.map((e) => `- ${e.type} [${e.stage}] — ${e.label}`).join("\n")}

${input.sampleWords.length > 0 ? `ПРИМЕР СЛОВ (для контекста тем):\n${input.sampleWords.slice(0, 15).map((w) => `- ${w.word} = ${w.translation}`).join("\n")}` : ""}

ВЫПОЛНИ ВНУТРЕННИЙ ПЕДАГОГИЧЕСКИЙ АНАЛИЗ и верни JSON строго такого формата:

{
  "engine_version": "1.0",
  "analysis": {
    "learner_zone_of_proximal_development": "Что ученик уже знает и что ему сейчас посильно",
    "recommended_lexical_load_per_lesson": ${levelProf.maxNewWordsPerLesson},
    "communicative_situations": ["ситуация1", "ситуация2"],
    "expected_difficulties": ["типичная ошибка1", "..."],
    "cultural_notes": ["культурная особенность, которую стоит упомянуть"]
  },
  "course_plan": {
    "main_theme": "Общая тема курса",
    "progression_rationale": "Почему уроки идут именно в таком порядке",
    "review_strategy": "Как организовано интервальное повторение"
  },
  "lessons_spec": [
    {
      "lesson_number": 1,
      "title": "Название урока",
      "goal": "После урока ученик сможет...",
      "communicative_situation": "В какой жизненной ситуации это пригодится",
      "new_words_count": число,
      "review_words_count": число,
      "planned_activities": [
        {
          "order": 1,
          "type": "flashcards",
          "stage": "language",
          "purpose": "Семантизация — знакомство с формой и значением",
          "target_element_count": 6
        }
      ],
      "quality_checklist": [
        "✓ первые 4-5 упражнений — только форма/значение",
        "✓ последнее упражнение — коммуникативное или игровое",
        "✓ типы не повторяются подряд более 2 раз"
      ]
    }
  ]
}

КРИТИЧЕСКИ ВАЖНО:
- В planned_activities для каждого урока должно быть 5-7 упражнений
- Первые 4-5 упражнений урока — ТОЛЬКО стадия "language" или простые "semi-communicative" (форма+значение)
- Последние 1-2 упражнения — "communicative" (коммуникация / игры)
- Используй ТОЛЬКО типы из списка выше
- Для tictactoe нужно ≥9 пар слов в уроке
- Не повторяй тип упражнения подряд более 2 раз
- new_words_count не превышает ${levelProf.maxNewWordsPerLesson}
- Всего слов во всех new_words_count = ${input.wordCount}
- В каждом уроке кроме первого review_words_count ≥ 2`;

    const started = Date.now();
    const model = "google/gemini-2.5-flash";

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: ENGINE_SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Engine AI error:", response.status, errText);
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
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";
    const clean = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    let spec: Record<string, unknown>;
    try {
      // Extract by outermost braces to be robust against extra prose
      const start = clean.indexOf("{");
      const end = clean.lastIndexOf("}");
      spec = JSON.parse(start >= 0 && end > start ? clean.slice(start, end + 1) : clean);
    } catch (e) {
      console.error("Engine JSON parse failed:", e, "content:", clean.substring(0, 400));
      throw new Error("Engine returned invalid JSON");
    }

    const duration = Date.now() - started;

    return new Response(
      JSON.stringify({
        spec,
        meta: {
          model,
          duration_ms: duration,
          age_profile: ageProf,
          level_profile: levelProf,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("pedagogical-engine error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
