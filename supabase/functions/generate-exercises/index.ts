import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { buildFullContract, resolveLanguageProfile } from "../_shared/grammarContract.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const wordSchema = z.object({
  word: z.string().min(1).max(200),
  translation: z.string().min(1).max(200),
  transcription: z.string().max(200).optional(),
  example_sentence: z.string().max(500).optional(),
  difficulty: z.string().max(10).optional(),
});

const exerciseRequestSchema = z.object({
  words: z.array(wordSchema).min(1, "At least one word is required").max(100, "Maximum 100 words allowed"),
  exerciseType: z.enum(['quiz', 'flashcards', 'fill-blanks']),
  count: z.number().int().min(1).max(20).optional().default(5),
  learnerLevel: z.enum(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']).optional().default('A1'),
  targetLanguage: z.string().max(100).optional().default('изучаемый язык'),
  targetLanguageCode: z.string().max(20).nullish(),
  languageProfileId: z.string().uuid().nullish(),
  moduleId: z.string().uuid().nullish(),
  lessonId: z.string().uuid().nullish(),
  courseId: z.string().uuid().nullish(),
});

// Методологическая база для промптов
const METHODOLOGY_CONTEXT = `
МЕТОДОЛОГИЧЕСКИЕ ПРИНЦИПЫ (обязательны к соблюдению):

1. ТИПЫ УПРАЖНЕНИЙ по уровню коммуникативности:
   • Языковые (тренировочные): фокус на правильность формы, жёсткий контроль
   • Условно-речевые: правильность + ситуативная уместность
   • Речевые (коммуникативные): свободное использование

2. ПРОГРЕССИЯ СЛОЖНОСТИ:
   • Начинать с распознавания (рецептивные)
   • Переходить к воспроизведению (репродуктивные)
   • Завершать продуктивными заданиями

3. ПЕДАГОГИЧЕСКИЕ ОГРАНИЧЕНИЯ:
   • Избегать перегрузки объяснениями
   • Учитывать частотность слов
   • Использовать контекстно уместные примеры
   • Не смешивать уровни сложности

4. КАЧЕСТВО КОНТЕНТА:
   • Точность важнее креативности
   • Каждое упражнение должно иметь чёткую учебную цель
   • Дистракторы должны быть правдоподобными, но не запутывающими

5. ПРАВИЛА КОНТЕКСТА И ГРАММАТИКИ:
   • Для уровней A1/A2: только простая лексика и базовая грамматика (настоящее время, SVO)
   • НЕ склонять целевые слова по падежам — использовать начальную/словарную форму
   • ПРОВЕРЯТЬ грамматическую правильность каждого предложения перед выводом
   • Предложения должны звучать естественно для носителя языка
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
    const rateLimitResponse = await checkRateLimit(user.id, "generate-exercises", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    // Parse and validate input
    const rawBody = await req.json();
    
    const validationResult = exerciseRequestSchema.safeParse(rawBody);
    if (!validationResult.success) {
      console.log("Validation error:", validationResult.error.errors);
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { words, exerciseType, count, learnerLevel, targetLanguage, targetLanguageCode, languageProfileId, moduleId, lessonId, courseId } = validationResult.data;

    // Check for prompt injection in word data
    const textsToCheck = words.flatMap(w => [w.word, w.translation, w.example_sentence].filter(Boolean)) as string[];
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

    const wordsText = words.map(w => 
      `- "${w.word}" = "${w.translation}"${w.example_sentence ? ` (пример: ${w.example_sentence})` : ''}`
    ).join('\n');

    // Inject verified LAB-derived GRAMMAR CONTRACT before methodology.
    const { profile: langProfile, profileId, source: profileSource } = await resolveLanguageProfile({
      profileId: languageProfileId,
      moduleId,
      lessonId,
      courseId,
      code: targetLanguageCode,
      name: targetLanguage || null,
    });
    const grammarContract = await buildFullContract(langProfile);

    let systemPrompt = `${grammarContract}

Ты — AI-методист для генерации языковых упражнений.
${METHODOLOGY_CONTEXT}
Отвечай ТОЛЬКО валидным JSON без markdown.`;

    let userPrompt = '';

    if (exerciseType === 'quiz') {
      userPrompt = `Создай ${count} вопросов теста для уровня ${learnerLevel}.

СЛОВА:
${wordsText}

ТРЕБОВАНИЯ:
• Тип упражнения: языковое (рецептивное) — выбор правильного варианта
• Дистракторы должны быть правдоподобными, но не запутывающими
• Для уровня ${learnerLevel} используй соответствующую сложность

Формат ответа (ТОЛЬКО JSON):
{
  "exercises": [
    {
      "type": "quiz",
      "question": "Как переводится слово 'hello'?",
      "correct_answer": "привет",
      "options": ["привет", "пока", "спасибо", "да"],
      "word": "hello",
      "skill_target": "vocabulary",
      "difficulty": "${learnerLevel}"
    }
  ]
}`;
    } else if (exerciseType === 'flashcards') {
      userPrompt = `Создай ${count} карточек для уровня ${learnerLevel}.

СЛОВА:
${wordsText}

ТРЕБОВАНИЯ:
• Тип упражнения: языковое — запоминание через ассоциации
• Подсказки должны помогать вспомнить, а не давать прямой ответ
• Добавь мнемонические ассоциации где возможно

Формат ответа (ТОЛЬКО JSON):
{
  "exercises": [
    {
      "type": "flashcard",
      "front": "hello",
      "back": "привет",
      "hint": "Используется для приветствия",
      "mnemonic": "Звучит как 'хелло' — помаши рукой",
      "word": "hello",
      "skill_target": "vocabulary"
    }
  ]
}`;
    } else if (exerciseType === 'fill-blanks') {
      userPrompt = `Создай ${count} упражнений на заполнение пропусков для уровня ${learnerLevel}.

СЛОВА:
${wordsText}

ТРЕБОВАНИЯ:
• Тип упражнения: условно-речевое — использование в контексте
• Контекст должен однозначно указывать на правильный ответ
• Для уровня ${learnerLevel}: ${learnerLevel === 'A1' || learnerLevel === 'A2' ? 'простые предложения' : 'более сложные конструкции'}

Формат ответа (ТОЛЬКО JSON):
{
  "exercises": [
    {
      "type": "fill-blank",
      "sentence": "___ is the most common greeting in English.",
      "answer": "Hello",
      "translation": "___ — самое распространённое приветствие в английском.",
      "word": "hello",
      "skill_target": "vocabulary",
      "context_hint": "приветствие"
    }
  ]
}`;
    }

    console.log("Generating exercises:", { exerciseType, wordCount: words.length, count, learnerLevel });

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
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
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

    console.log("AI response received, length:", content.length);

    // Parse JSON from response
    let exercises;
    try {
      // Remove potential markdown code blocks
      const cleanContent = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();
      
      const parsed = JSON.parse(cleanContent);
      exercises = parsed.exercises || parsed;
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError);
      throw new Error("Failed to parse AI response as JSON");
    }

    return new Response(JSON.stringify({
      exercises,
      languageProfileId: profileId,
      profileUsed: !!profileId,
      profileSource,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in generate-exercises:", error);
    return new Response(JSON.stringify({ 
      error: "Unknown error" 
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
