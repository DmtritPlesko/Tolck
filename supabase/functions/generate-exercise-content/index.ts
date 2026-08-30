import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { buildFullContract, resolveLanguageProfile } from "../_shared/grammarContract.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALLOWED_EXERCISE_TYPES = [
  "fill_blanks",
  "sorting",
  "match_arrows",
  "translation",
  "missing_letters",
  "word_order",
  "flashcards",
  "quiz",
  "dialogue_choice",
  "soup",
] as const;

const wordSchema = z.object({
  word: z.string().min(1).max(200),
  translation: z.string().min(1).max(200),
  example_sentence: z.string().max(500).nullish(),
  example_translation: z.string().max(500).nullish(),
}).passthrough();

const requestSchema = z.object({
  exerciseType: z.enum(ALLOWED_EXERCISE_TYPES),
  words: z.array(wordSchema).min(1).max(100),
  lessonTitle: z.string().max(300).nullish(),
  lessonDescription: z.string().max(2000).nullish(),
  targetLanguage: z.string().max(100).nullish(),
  targetLanguageCode: z.string().max(20).nullish(),
  languageProfileId: z.string().uuid().nullish(),
  moduleId: z.string().uuid().nullish(),
  lessonId: z.string().uuid().nullish(),
  courseId: z.string().uuid().nullish(),
  nativeLanguage: z.string().max(100).nullish(),
  learnerLevel: z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]).nullish(),
  direction: z.enum(["target", "native"]).nullish(),
  includeDistractors: z.boolean().nullish(),
  count: z.number().int().min(1).max(30).nullish(),
  maxItems: z.number().int().min(1).max(30).nullish(),
  minWordsPerSentence: z.number().int().min(2).max(8).nullish(),
  customInstruction: z.string().max(1000).nullish(),
  guestToken: z.string().max(200).nullish(),
});

interface Word {
  word: string;
  translation: string;
  example_sentence?: string;
  example_translation?: string;
}

interface GenerateRequest {
  exerciseType: string;
  words: Word[];
  lessonTitle?: string;
  lessonDescription?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  learnerLevel?: string;
  // word_order filters
  direction?: "target" | "native";
  includeDistractors?: boolean;
  // dialogue_choice: number of questions to generate
  count?: number;
  maxItems?: number;
  minWordsPerSentence?: number;
  customInstruction?: string;
}

// Методические требования для каждого типа упражнения
const EXERCISE_REQUIREMENTS = {
  word_order: {
    minWords: 3, // Минимум 3 слова в предложении для порядка слов
    maxWords: 10,
    minSentences: 3,
    description: "Предложения для упражнения на порядок слов должны содержать минимум 3 слова"
  },
  fill_blanks: {
    minSentenceLength: 4, // Минимум 4 слова в предложении для пропусков
    minSentences: 3,
    description: "Предложения для заполнения пропусков должны иметь достаточный контекст"
  },
  sorting: {
    minItems: 4, // Минимум 4 элемента для сортировки
    minCategories: 2,
    maxCategories: 4,
    description: "Для сортировки нужно минимум 4 элемента и 2 логичные категории"
  },
  match_arrows: {
    minPairs: 4, // Минимум 4 пары для сопоставления
    maxPairs: 8,
    description: "Для сопоставления нужно 4-8 пар слов"
  },
  translation: {
    minSentenceLength: 3, // Минимум 3 слова для перевода
    minSentences: 3,
    description: "Предложения для перевода должны быть содержательными"
  },
  missing_letters: {
    minWordLength: 3, // Минимум 3 буквы в слове
    minWords: 4,
    description: "Слова для пропущенных букв должны быть достаточной длины"
  },
  soup: {
    minWords: 3,
    description: "Игра 'Суп-переводчик': нужны слова для генерации предложений"
  }
};

// Методологические принципы для промптов
const METHODOLOGY_CONTEXT = `
ДИДАКТИЧЕСКИЕ ПРИНЦИПЫ (СТРОГО СОБЛЮДАТЬ):

1. ЛОГИЧНОСТЬ И ОСМЫСЛЕННОСТЬ:
   • Каждое упражнение должно иметь чёткую учебную цель
   • Контент должен быть осмысленным и естественным
   • Избегать абсурдных или бессмысленных примеров

2. СООТВЕТСТВИЕ ТИПУ УПРАЖНЕНИЯ:
   • Порядок слов: предложения МИНИМУМ из 3 слов (иначе нет смысла)
   • Заполнение пропусков: достаточный контекст для угадывания
   • Сортировка: логичные, взаимоисключающие категории
   • Сопоставление: чёткие однозначные пары
   • Перевод: полноценные предложения, не обрывки
   • Пропущенные буквы: слова от 3 букв

3. ПЕДАГОГИЧЕСКАЯ ПРОГРЕССИЯ:
   • От простого к сложному внутри упражнения
   • Первые примеры - самые лёгкие
   • Постепенное усложнение

4. КАЧЕСТВО КОНТЕНТА:
   • Грамматически правильные предложения
   • Культурно корректные примеры
   • Естественный язык (не калька)
   • Полезные, частотные конструкции

5. ЗАПРЕТЫ:
   • НЕ использовать односложные предложения для word_order
   • НЕ создавать категории с одним элементом
   • НЕ давать слишком короткие слова для missing_letters
   • НЕ смешивать уровни сложности хаотично

6. ПРАВИЛА ДЛЯ КОНТЕКСТНЫХ УПРАЖНЕНИЙ:
   • Для уровней A1 и A2: используй ТОЛЬКО простую лексику и базовую грамматику (SVO, настоящее время, 3-5 слов)
   • НЕ склоняй целевые слова по падежам — используй начальную/словарную форму
   • ПРОВЕРЯЙ грамматическую правильность КАЖДОГО сгенерированного предложения
   • Убедись, что порядок слов соответствует нормам языка и предложения звучат естественно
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
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const rawBody = await req.json();
    const parsedBody = requestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parsedBody.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const body = parsedBody.data;

    // Try authenticated user first
    const authHeader = req.headers.get('Authorization');
    let userId: string | null = null;

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '').trim();
      // Prefer getClaims (JWKS-verified, fast); fallback to getUser
      try {
        const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims(token);
        if (!claimsErr && claimsData?.claims?.sub) {
          userId = claimsData.claims.sub as string;
        }
      } catch (_e) {
        // ignore, fallback below
      }
      if (!userId) {
        const { data: userData, error: userErr } = await supabase.auth.getUser(token);
        if (!userErr && userData?.user) userId = userData.user.id;
      }
      if (!userId) {
        console.log('Auth header present but token validation failed');
      }
    }

    // Fallback: validate guest access via shared game token or public lesson token
    if (!userId && body.guestToken) {
      const { data: sharedGame } = await supabase
        .from('shared_games')
        .select('created_by, is_active')
        .eq('public_token', body.guestToken)
        .eq('is_active', true)
        .maybeSingle();
      if (sharedGame?.created_by) {
        userId = sharedGame.created_by as string;
      }
    }

    if (!userId && body.guestToken) {
      const { data: publicLesson } = await supabase
        .from('lessons')
        .select('module_id, is_public')
        .eq('public_token', body.guestToken)
        .eq('is_public', true)
        .maybeSingle();

      if (publicLesson?.module_id) {
        const { data: module } = await supabase
          .from('modules')
          .select('owner_id')
          .eq('id', publicLesson.module_id)
          .maybeSingle();

        if (module?.owner_id) {
          userId = module.owner_id as string;
        }
      }
    }

    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limiting (by owner for guests)
    const rateLimitResponse = await checkRateLimit(userId, "generate-exercise-content", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const {
      exerciseType,
      words,
      lessonTitle,
      lessonDescription,
      targetLanguage,
      nativeLanguage,
      learnerLevel = "A1",
      direction = "target",
      includeDistractors = false,
      count,
      targetLanguageCode,
      languageProfileId,
      moduleId,
      lessonId,
      courseId,
    } = body;

    // Clamp dialogue_choice count (default 5, 1..30)
    const dialogueCount = Math.max(1, Math.min(30, Number(count) || 5));


    // Check for prompt injection in word data
    const textsToCheck = [
      lessonTitle, lessonDescription,
      ...words.flatMap(w => [w.word, w.translation, w.example_sentence])
    ].filter(Boolean) as string[];
    if (textsToCheck.some(t => detectPromptInjection(t))) {
      return new Response(
        JSON.stringify({ error: 'Invalid input detected' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Generating ${exerciseType} exercise with ${words.length} words`);

    // Проверка минимального количества слов
    const requirements = EXERCISE_REQUIREMENTS[exerciseType as keyof typeof EXERCISE_REQUIREMENTS];
    if (requirements) {
      const minItems = (requirements as any).minWords || (requirements as any).minItems || (requirements as any).minPairs || 3;
      if (words.length < minItems) {
        return new Response(
          JSON.stringify({ 
            error: `Недостаточно слов для этого типа упражнения. Требуется минимум ${minItems} слов.`,
            details: requirements.description
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const wordsContext = words.map(w => 
      `- "${w.word}" = "${w.translation}"${w.example_sentence ? ` (пример: "${w.example_sentence}" = "${w.example_translation || ''}")` : ''}`
    ).join('\n');

    // Улучшенные промпты с методическими требованиями
    const exercisePrompts: Record<string, string> = {
      fill_blanks: `Создай упражнение "Заполни пропуски".

ТРЕБОВАНИЯ:
- Сгенерируй 5 предложений, где одно целевое слово заменено на ___
- Каждое предложение должно содержать МИНИМУМ 4 слова (не считая пропуск)
- Контекст должен давать подсказку для угадывания слова
- Предложения должны быть грамматически правильными
- Прогрессия: первые предложения легче, последние сложнее

Формат JSON:
{
  "sentences": [
    { "text": "Предложение с ___ вместо слова (минимум 4 слова)", "answer": "правильное_слово", "hint": "перевод" }
  ]
}`,

      sorting: `Создай упражнение "Сортировка по категориям".

ТРЕБОВАНИЯ:
- Выбери 2 ЛОГИЧНЫЕ и ВЗАИМОИСКЛЮЧАЮЩИЕ категории для данных слов
- Категории должны быть понятны на уровне ${learnerLevel}
- МИНИМУМ 2 слова в каждой категории (лучше 3-4)
- Категории НЕ должны пересекаться
- Примеры категорий: действия/предметы, живое/неживое, еда/напитки

Формат JSON:
{
  "items": [
    { "id": "1", "text": "слово", "category": "Категория 1" }
  ],
  "categories": ["Категория 1", "Категория 2"],
  "instruction": "Распредели слова по категориям"
}`,

      match_arrows: `Создай упражнение "Соедини стрелками" (слово-перевод).

ТРЕБОВАНИЯ:
- Используй ${Math.min(Math.max(words.length, 4), 8)} пар слов
- Пары должны быть ОДНОЗНАЧНЫМИ (без омонимии)
- Переводы должны быть точными
- Порядок справа должен отличаться от порядка слева

Формат JSON:
{
  "pairs": [
    { "left": "слово на изучаемом языке", "right": "точный перевод" }
  ]
}`,

      translation: `Создай упражнение "Перевод предложений".

ТРЕБОВАНИЯ:
- Сгенерируй 5 предложений с целевыми словами
- Каждое предложение МИНИМУМ 3 слова
- Предложения должны быть осмысленными и полезными
- Грамматика соответствует уровню ${learnerLevel}
- Прогрессия от простого к сложному
- Для уровней A1/A2: используй ТОЛЬКО простую лексику и базовую грамматику (настоящее время, простые конструкции, 3-5 слов)
- НЕ склоняй целевые слова по падежам — используй их в начальной/словарной форме
- ОБЯЗАТЕЛЬНО проверь грамматическую правильность каждого предложения перед выводом

Формат JSON:
{
  "sentences": [
    { "source": "Предложение на изучаемом языке (мин. 3 слова)", "target": "Точный перевод" }
  ],
  "sourceLang": "${targetLanguage || 'Изучаемый язык'}",
  "targetLang": "${nativeLanguage || 'Родной язык'}"
}`,

      missing_letters: `Создай упражнение "Пропущенные буквы".

ТРЕБОВАНИЯ:
- Используй слова длиной МИНИМУМ 3 буквы
- Слишком короткие слова (1-2 буквы) ИСКЛЮЧИ
- Скрывай около 40% букв в слове
- Оставляй первую и последнюю букву видимыми для опоры

Формат JSON:
{
  "words": [
    { "word": "слово (мин. 3 буквы)", "translation": "перевод" }
  ],
  "hidePercentage": 40
}`,

      word_order: (() => {
        const sentenceLang = direction === "native"
          ? (nativeLanguage || "родной язык ученика")
          : (targetLanguage || "изучаемый язык");
        const hintLang = direction === "native"
          ? (targetLanguage || "изучаемый язык")
          : (nativeLanguage || "родной язык ученика");
        return `Создай упражнение "Порядок слов в предложении".

ЯЗЫК СОСТАВЛЕНИЯ ПРЕДЛОЖЕНИЙ: ${sentenceLang}
ЯЗЫК ПЕРЕВОДА-ПОДСКАЗКИ: ${hintLang}
- Все слова массива "correctOrder" ДОЛЖНЫ быть на языке: ${sentenceLang}
- Поле "translation" ДОЛЖНО быть на языке: ${hintLang}

КРИТИЧЕСКИ ВАЖНО:
- Каждое предложение должно содержать МИНИМУМ 3 СЛОВА
- Предложения из 1-2 слов ЗАПРЕЩЕНЫ
- Оптимально: 4-7 слов; максимум: 10

ТРЕБОВАНИЯ:
- Сгенерируй 5 предложений с целевыми словами
- Грамматически правильные, естественный порядок слов для ${sentenceLang}
- Прогрессия: от коротких (3-4 слова) к длинным (5-7 слов)
- Для уровней A1/A2: простая лексика и базовая грамматика
- ОБЯЗАТЕЛЬНО проверь грамматику каждого предложения

${includeDistractors ? `ДОПОЛНИТЕЛЬНОЕ ТРЕБОВАНИЕ — ЛИШНИЕ СЛОВА:
- Для КАЖДОГО предложения добавь массив "distractors" из 2-3 слов на языке ${sentenceLang}
- Это слова-отвлекатели: НЕ входят в "correctOrder", но правдоподобны (близкие по теме, той же части речи)
- Они НЕ должны позволять составить правильный альтернативный вариант предложения
- Слова в "distractors" НЕ должны дублировать слова из "correctOrder"` : `БЕЗ ЛИШНИХ СЛОВ:
- Поле "distractors" НЕ добавляй (или оставь пустой массив)
- Только необходимые слова в "correctOrder"`}

Формат JSON:
{
  "sentences": [
    { "correctOrder": ["Слово1","слово2","слово3","слово4"], "translation": "перевод-подсказка"${includeDistractors ? `, "distractors": ["лишнее1","лишнее2"]` : ""} }
  ]
}`;
      })(),


      flashcards: `Создай набор карточек для изучения слов.

ТРЕБОВАНИЯ:
- Создай карточку для каждого слова из списка
- Каждая карточка содержит: слово, перевод и подсказку (hint)
- Подсказка должна помогать запомнить слово (контекст, ассоциация, пример использования)
- Подсказки на родном языке ученика

Формат JSON:
{
  "cards": [
    { "word": "слово на изучаемом языке", "translation": "перевод", "hint": "подсказка для запоминания" }
  ]
}`,

      quiz: `Создай тест (quiz) по словам.

ТРЕБОВАНИЯ:
- Создай 5 вопросов с 4 вариантами ответа каждый
- Только 1 правильный ответ на вопрос
- КРИТИЧНО: значение поля "correct" ДОЛЖНО ПОБУКВЕННО совпадать с одним из элементов массива "options" (тот же регистр, без лишних пробелов и знаков препинания)
- НЕ добавляй пояснений, нумерации или префиксов вроде "A)", "1." ни в options, ни в correct
- Варианты должны быть уникальны (без дубликатов)
- Неправильные варианты должны быть правдоподобными
- Вопросы на родном языке, варианты на изучаемом (или наоборот)

Формат JSON:
{
  "questions": [
    { "question": "Как переводится слово?", "options": ["вариант1", "вариант2", "вариант3", "вариант4"], "correct": "вариант1" }
  ]
}`,

      dialogue_choice: `Создай упражнение "Диалог: выбор ответа" — мультиплеер-выбор по короткому диалогу.

ЯЗЫК ВОПРОСОВ И ВАРИАНТОВ: ${targetLanguage || 'изучаемый язык'}
ЯЗЫК ОБЪЯСНЕНИЙ ("explanation"): ${nativeLanguage || 'русский'}
УРОВЕНЬ: ${learnerLevel}

ЗАДАЧА:
- Создай РОВНО ${dialogueCount} объектов диалога (вопрос + 3 варианта ответа). Это число фиксированное и не должно меняться.
- Используй слова из списка ниже как целевые. Если ${dialogueCount} > количества слов — слова можно использовать повторно (но формулируй разные вопросы и ответы). Если ${dialogueCount} < количества слов — выбери самые удобные для естественного диалога.
- В КАЖДОМ объекте: короткая, естественная реплика-вопрос (стимул) и ровно ТРИ варианта ответа (A, B, C), из них только ОДИН логически и языково правильный.
- Целевое слово ОБЯЗАТЕЛЬНО появляется в question, в правильном ответе, ИЛИ в обоих — НИКОГДА только в неправильном варианте.

ТРЕБОВАНИЯ ПО УРОВНЯМ (неправильные варианты должны ЯВНО отличаться от правильного):
- A1: вопрос ≤ 6–8 слов, настоящее время, частотная лексика. Ответ ≤ 6 слов. Неправильные — на ДРУГУЮ тему, не подходят к вопросу ни по смыслу, ни по контексту.
- A2: вопрос ≤ 10 слов, простое настоящее/прошедшее. Неправильные — про другую ситуацию, другой объект или другое действие; не являются разумным ответом на вопрос.
- B1: вопрос ≤ 12 слов, разные времена, модальные. Неправильные — логически НЕ отвечают на вопрос (отвечают на другой вопрос или меняют тему).
- B2: вопрос ≤ 15 слов, сложные конструкции. Неправильные — затрагивают смежную тему, но содержат явное смысловое противоречие с вопросом.
- C1: вопрос ≤ 18 слов, идиомы, импликатуры. Неправильные — прагматически неуместны (нарушают регистр, импликатуру или коммуникативное намерение).

ОБЩИЕ ОГРАНИЧЕНИЯ:
- Диалог должен звучать НАТУРАЛЬНО, как живая речь — не как учебник.
- КРИТИЧНО: неправильные варианты должны ЗНАЧИТЕЛЬНО отличаться от правильного по смыслу. Они НЕ должны быть равноправными альтернативами, подходящими к контексту вопроса. Пользователь, понявший вопрос, должен сразу видеть, что эти варианты — не ответ.
- Неправильные варианты НЕ должны быть синонимами, парафразами или вариациями правильного ответа.
- Неправильные варианты НЕ должны просто менять один член предложения у правильного — стройте их на других основах (другая тема / другое действие / другой объект / другое время или место).
- При этом неправильные варианты остаются грамматически корректными и осмысленными сами по себе — НЕ абсурдными и не бессмысленными.
- Все три варианта примерно одинаковой длины (±30%).
- Целевое слово используется ГРАММАТИЧЕСКИ ПРАВИЛЬНО в нужной форме.
- Если слово есть и в question, и в ответе — используй РАЗНЫЕ формы/коллокации, если язык допускает.
- НЕ выделяй и НЕ маркируй правильный ответ в тексте вариантов.
- "word_in" укажи честно: "question" / "answer" / "both".
- "explanation" — 1–2 коротких предложения на ${nativeLanguage || 'русский'}: почему этот ответ правильный и почему другие — нет.

ПРОВЕРЬ перед выдачей:
☑ Целевое слово НЕ только в неправильных вариантах
☑ Один и только один правильный ответ
☑ Длина вариантов сопоставима
☑ Неправильные варианты ЯВНО не подходят к вопросу (не являются разумной альтернативой правильному)
☑ Диалог звучит естественно

Формат JSON:
{
  "items": [
    {
      "word": "целевое слово",
      "translation": "перевод",
      "level": "${learnerLevel}",
      "question": "реплика-вопрос",
      "word_in": "question",
      "options": [
        { "id": "A", "text": "вариант A" },
        { "id": "B", "text": "вариант B" },
        { "id": "C", "text": "вариант C" }
      ],
      "correct": "A",
      "explanation": "краткое пояснение на родном языке"
    }
  ]
}`,


      soup: `Создай данные для мини-игры "Суп-переводчик".

В игре пользователь видит предложение на родном языке (${nativeLanguage || 'русский'}) и собирает его перевод на изучаемом языке (${targetLanguage || 'целевой язык'}), перетаскивая слова-ингредиенты в кастрюлю в правильном порядке. После того как предложение собрано, показывается КУЛЬТУРНОЕ БЛЮДО из страны/культуры изучаемого языка.

ТРЕБОВАНИЯ К ПРЕДЛОЖЕНИЯМ:
- Ровно 5 предложений
- Поле "original" — предложение на родном языке (${nativeLanguage || 'русский'})
- Поле "words" — массив слов на изучаемом языке (${targetLanguage || 'целевой язык'}) в правильном порядке
- Каждое предложение на изучаемом языке должно содержать МИНИМУМ ${body.minWordsPerSentence || 3} слова в массиве "words". Запрещены варианты из 1–2 слов.
- Уровень ${learnerLevel}: ${learnerLevel === 'A1' || learnerLevel === 'A2' ? '3-5 слов, простые глаголы и существительные, настоящее время' : '5-8 слов, можно прилагательные и предлоги'}
- Тема урока (${lessonTitle || 'общая лексика'}) должна присутствовать минимум в 3 из 5 предложений
- Используй преимущественно слова из списка доступных
- Слова с заглавной буквы только если это начало предложения
- Грамматика и порядок слов должны быть КОРРЕКТНЫ для изучаемого языка
- НЕ добавляй пунктуацию внутрь слов в "words"

ТРЕБОВАНИЯ К БЛЮДАМ (поле "dish"):
- Каждому предложению соответствует РЕАЛЬНОЕ традиционное блюдо из культуры/страны изучаемого языка (${targetLanguage || 'целевой язык'})
- Это могут быть супы, основные блюда, десерты, выпечка, напитки — типичные именно для этой культуры
- ВСЕ 5 блюд должны быть РАЗНЫМИ
- Предпочитай узнаваемые, культурно значимые блюда (для финского: mämmi, karjalanpiirakka, runebergintorttu, lohikeitto, korvapuusti; для итальянского: risotto, tiramisù, ossobuco; для японского: takoyaki, okonomiyaki, dorayaki; и т.д.)
- Поле "name" — название блюда на изучаемом языке (${targetLanguage || 'целевой язык'}) в правильном написании с диакритикой
- Поле "wikipediaTitle" — точное название статьи в АНГЛИЙСКОЙ Википедии (en.wikipedia.org) для получения фотографии (например "Mämmi", "Karelian pasty", "Runeberg torte", "Tiramisu", "Takoyaki")
- Поле "description" — одно короткое предложение на родном языке (${nativeLanguage || 'русский'}), описывающее блюдо
- Блюдо НЕ обязано быть связано со словами в предложении — оно связано с КУЛЬТУРОЙ языка

Формат JSON:
{
  "sentences": [
    {
      "original": "Я иду в магазин",
      "words": ["I", "go", "to", "the", "store"],
      "dish": {
        "name": "Mämmi",
        "wikipediaTitle": "Mämmi",
        "description": "Традиционный финский пасхальный десерт из ржаной муки и солода"
      }
    }
  ]
}`
    };

    // Load the verified Language Analysis Block for this target language and
    // prepend the compact GRAMMAR CONTRACT — forces the model to anchor every
    // generated form to a verified rule (rare-language-processor skill, MGP).
    const { profile: langProfile, profileId, source: profileSource } = await resolveLanguageProfile({
      profileId: languageProfileId,
      moduleId,
      lessonId,
      courseId,
      code: targetLanguageCode,
      name: targetLanguage || null,
    });
    const grammarContract = await buildFullContract(langProfile);

    const systemPrompt = `${grammarContract}

Ты — педагогический AI для создания качественных языковых упражнений.

${METHODOLOGY_CONTEXT}

КОНТЕКСТ:
- Урок: ${lessonTitle || 'Урок языка'}
${lessonDescription ? `- Описание: ${lessonDescription}` : ''}
- Уровень ученика: ${learnerLevel}
- Изучаемый язык: ${targetLanguage || 'определяется по словам'}
- Родной язык: ${nativeLanguage || 'русский'}

ДОСТУПНЫЕ СЛОВА (использовать ТОЛЬКО их):
${wordsContext}

ФОРМАТ ОТВЕТА: Только валидный JSON без markdown-разметки.`;

    const userPrompt = exercisePrompts[exerciseType] || exercisePrompts.match_arrows;

    // ---- Reusable cache lookup -------------------------------------------
    // Same exercise type + language + level + topic + word set => reuse.
    const signature = wordSignature(words);
    const cacheKey = await buildCacheKey([
      exerciseType,
      normalizeText(targetLanguage || targetLanguageCode || ""),
      String(learnerLevel || "A1").toUpperCase(),
      normalizeText(lessonTitle || ""),
      signature,
      body.minWordsPerSentence ?? "",
      body.maxItems ?? "",
      dialogueCount,
      normalizeText(body.customInstruction || ""),
      normalizeText(nativeLanguage || ""),
    ]);

    // Teacher corrections for this language profile — applied on top of any
    // cached payload so we never serve content a teacher already flagged.
    let corrections: CorrectionRow[] = [];
    if (profileId) {
      const { data: corrRows } = await supabase
        .from("user_corrections")
        .select("original_text, corrected_text")
        .eq("language_profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(300);
      corrections = (corrRows || []) as CorrectionRow[];
    }

    const { data: cached } = await supabase
      .from("exercise_content_cache")
      .select("id, settings, hits")
      .eq("cache_key", cacheKey)
      .maybeSingle();

    if (cached?.settings) {
      const patched = applyCorrections(exerciseType, cached.settings, corrections);
      if (patched) {
        await supabase
          .from("exercise_content_cache")
          .update({
            hits: (cached.hits ?? 0) + 1,
            last_used_at: new Date().toISOString(),
            settings: patched.applied > 0 ? patched.settings : cached.settings,
            corrections_applied: patched.applied,
          })
          .eq("id", cached.id);
        console.log("Cache hit for", exerciseType, "corrections applied:", patched.applied);
        return new Response(
          JSON.stringify({
            settings: patched.settings,
            cached: true,
            correctionsApplied: patched.applied,
            languageProfileId: profileId,
            profileUsed: !!profileId,
            profileSource,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      // Flagged without a usable fix — drop the stale entry and regenerate.
      await supabase.from("exercise_content_cache").delete().eq("id", cached.id);
      console.log("Cache entry invalidated by corrections, regenerating");
    }

    console.log("Calling Lovable AI for exercise generation...");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Превышен лимит запросов, попробуйте позже" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Требуется пополнение баланса Lovable AI" }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    console.log("AI response received, parsing...");

    // Robust JSON extraction from AI response
    let exerciseSettings;
    try {
      if (!content || typeof content !== 'string' || content.trim().length === 0) {
        console.error("AI returned empty content, raw data:", JSON.stringify(data));
        throw new Error("AI returned empty response");
      }

      // Step 1: Remove markdown code blocks
      let cleaned = content
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        .trim();

      // Step 2: Find JSON boundaries
      const jsonStart = cleaned.search(/[\{\[]/);
      const lastBrace = cleaned.lastIndexOf('}');
      const lastBracket = cleaned.lastIndexOf(']');
      const jsonEnd = jsonStart !== -1 && cleaned[jsonStart] === '[' ? lastBracket : lastBrace;

      if (jsonStart === -1 || jsonEnd === -1 || jsonEnd < jsonStart) {
        console.error("No JSON found in AI response:", content);
        throw new Error("No JSON object found in AI response");
      }

      cleaned = cleaned.substring(jsonStart, jsonEnd + 1);

      // Step 3: Attempt parse
      try {
        exerciseSettings = JSON.parse(cleaned);
      } catch {
        // Step 4: Fix common issues and retry
        cleaned = cleaned
          .replace(/,\s*}/g, "}")
          .replace(/,\s*]/g, "]")
          .replace(/[\x00-\x1F\x7F]/g, "");
        exerciseSettings = JSON.parse(cleaned);
      }
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse exercise content from AI");
    }

    // Пост-валидация сгенерированного контента
    const validationErrors = validateExerciseContent(exerciseType, exerciseSettings);
    if (validationErrors.length > 0) {
      console.warn("Validation warnings:", validationErrors);
      // Пытаемся исправить очевидные проблемы
      exerciseSettings = fixExerciseContent(exerciseType, exerciseSettings);
    }

    // Apply existing corrections to freshly generated content too, then cache.
    const patchedFresh = applyCorrections(exerciseType, exerciseSettings, corrections);
    if (patchedFresh) exerciseSettings = patchedFresh.settings;

    try {
      await supabase
        .from("exercise_content_cache")
        .upsert(
          {
            cache_key: cacheKey,
            exercise_type: exerciseType,
            target_language: targetLanguage || targetLanguageCode || null,
            learner_level: String(learnerLevel || "A1").toUpperCase(),
            topic: lessonTitle || null,
            language_profile_id: profileId || null,
            word_signature: signature,
            settings: exerciseSettings,
            corrections_applied: patchedFresh?.applied ?? 0,
            hits: 0,
            last_used_at: new Date().toISOString(),
          },
          { onConflict: "cache_key" }
        );
    } catch (cacheError) {
      console.warn("Failed to store exercise cache entry:", cacheError);
    }

    console.log("Exercise generated successfully:", exerciseType);

    return new Response(
      JSON.stringify({ 
        settings: exerciseSettings,
        cached: false,
        warnings: validationErrors.length > 0 ? validationErrors : undefined,
        languageProfileId: profileId,
        profileUsed: !!profileId,
        profileSource,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );


  } catch (error) {
    console.error("Error generating exercise:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});


// ============================================================================
// Reusable content cache
// Identical requests (same exercise type, language, level, topic and word set)
// reuse previously generated content instead of paying for a new AI call.
// Teacher corrections are applied on top of the cached content, so a cached
// item is only ever served when it is either untouched (no error reported) or
// already fixed.
// ============================================================================

const normalizeText = (v: unknown) =>
  String(v ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s\u00a0]+/g, " ")
    .replace(/[.,!?;:"'«»„“”]/g, "")
    .trim();

async function buildCacheKey(parts: (string | number | null | undefined)[]) {
  const raw = parts.map((p) => String(p ?? "")).join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function wordSignature(words: { word: string; translation: string }[]) {
  return words
    .map((w) => `${normalizeText(w.word)}=${normalizeText(w.translation)}`)
    .sort()
    .join(",");
}

interface CorrectionRow {
  original_text: string;
  corrected_text: string;
}

/** Applies teacher corrections to cached content.
 *  Returns null when a correction touches the content but cannot be applied
 *  safely — the caller then regenerates instead of serving a faulty item. */
function applyCorrections(
  exerciseType: string,
  settings: any,
  corrections: CorrectionRow[],
): { settings: any; applied: number } | null {
  if (!corrections.length) return { settings, applied: 0 };
  const clone = JSON.parse(JSON.stringify(settings));
  let applied = 0;

  if (exerciseType === "soup" && Array.isArray(clone.sentences)) {
    // Soup corrections are stored as "original → word word word".
    const map = new Map<string, { original: string; words: string[] } | null>();
    for (const c of corrections) {
      const key = normalizeText(c.original_text.split("→")[0]);
      if (!key) continue;
      const parts = c.corrected_text.split("→");
      if (parts.length < 2) {
        map.set(key, null);
        continue;
      }
      const original = parts[0].trim();
      const words = parts.slice(1).join("→").trim().split(/\s+/).filter(Boolean);
      map.set(key, original && words.length > 0 ? { original, words } : null);
    }
    const next: any[] = [];
    for (const sentence of clone.sentences) {
      const key = normalizeText(sentence?.original);
      if (!map.has(key)) {
        next.push(sentence);
        continue;
      }
      const fix = map.get(key);
      if (!fix) return null; // reported as broken, no usable replacement
      next.push({ ...sentence, original: fix.original, words: fix.words });
      applied++;
    }
    if (next.length === 0) return null;
    clone.sentences = next;
    return { settings: clone, applied };
  }

  // Generic path: plain single-line substitution anywhere in the payload.
  let json = JSON.stringify(clone);
  for (const c of corrections) {
    const original = c.original_text.trim();
    const corrected = c.corrected_text.trim();
    if (!original || original.includes("\n") || original.length < 3) continue;
    const encodedOriginal = JSON.stringify(original).slice(1, -1);
    if (!json.includes(encodedOriginal)) continue;
    if (!corrected || corrected.includes("\n")) return null;
    json = json.split(encodedOriginal).join(JSON.stringify(corrected).slice(1, -1));
    applied++;
  }
  return { settings: JSON.parse(json), applied };
}

// Валидация сгенерированного контента
function validateExerciseContent(exerciseType: string, settings: any): string[] {
  const errors: string[] = [];

  switch (exerciseType) {
    case "word_order":
      if (settings.sentences) {
        settings.sentences.forEach((s: any, i: number) => {
          if (s.correctOrder && s.correctOrder.length < 3) {
            errors.push(`Предложение ${i + 1}: содержит менее 3 слов (${s.correctOrder.length})`);
          }
        });
      }
      break;

    case "fill_blanks":
      if (settings.sentences) {
        settings.sentences.forEach((s: any, i: number) => {
          const wordCount = s.text?.split(/\s+/).length || 0;
          if (wordCount < 3) {
            errors.push(`Предложение ${i + 1}: слишком короткое (${wordCount} слов)`);
          }
        });
      }
      break;

    case "sorting":
      if (settings.categories && settings.items) {
        const categoryCounts: Record<string, number> = {};
        settings.items.forEach((item: any) => {
          categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
        });
        Object.entries(categoryCounts).forEach(([cat, count]) => {
          if (count < 2) {
            errors.push(`Категория "${cat}": содержит менее 2 элементов`);
          }
        });
      }
      break;

    case "missing_letters":
      if (settings.words) {
        settings.words.forEach((w: any, i: number) => {
          if (w.word && w.word.length < 3) {
            errors.push(`Слово ${i + 1} "${w.word}": слишком короткое для этого упражнения`);
          }
        });
      }
      break;

    case "translation":
      if (settings.sentences) {
        settings.sentences.forEach((s: any, i: number) => {
          const wordCount = s.source?.split(/\s+/).length || 0;
          if (wordCount < 2) {
            errors.push(`Предложение ${i + 1}: слишком короткое для перевода`);
          }
        });
      }
      break;

    case "soup":
      if (settings.sentences) {
        settings.sentences.forEach((s: any, i: number) => {
          const wordCount = Array.isArray(s.words) ? s.words.length : 0;
          if (wordCount < 3) {
            errors.push(`Предложение ${i + 1}: содержит менее 3 слов (${wordCount})`);
          }
        });
      }
      break;

    case "quiz":
      if (settings.questions) {
        settings.questions.forEach((q: any, i: number) => {
          if (!q.options || !Array.isArray(q.options) || q.options.length < 2) {
            errors.push(`Вопрос ${i + 1}: недостаточно вариантов ответа`);
            return;
          }
          if (!q.correct) {
            errors.push(`Вопрос ${i + 1}: не указан правильный ответ`);
            return;
          }
          const norm = (s: any) => String(s ?? "").toLowerCase().trim().replace(/[.,!?;:'"«»„""\-–—()[\]{}]/g, "").replace(/\s+/g, " ");
          const correctNorm = norm(q.correct);
          const hasMatch = q.options.some((o: any) => norm(o) === correctNorm);
          if (!hasMatch) {
            errors.push(`Вопрос ${i + 1}: правильный ответ "${q.correct}" не найден среди вариантов`);
          }
        });
      }
      break;
  }


  return errors;
}

// Попытка исправить проблемы в контенте
function fixExerciseContent(exerciseType: string, settings: any): any {
  switch (exerciseType) {
    case "word_order":
      // Удаляем предложения с менее чем 3 словами
      if (settings.sentences) {
        settings.sentences = settings.sentences.filter((s: any) => 
          s.correctOrder && s.correctOrder.length >= 3
        );
      }
      break;

    case "missing_letters":
      // Удаляем слишком короткие слова
      if (settings.words) {
        settings.words = settings.words.filter((w: any) => 
          w.word && w.word.length >= 3
        );
      }
      break;

    case "soup":
      if (Array.isArray(settings.sentences)) {
        settings.sentences = settings.sentences.filter((s: any) =>
          Array.isArray(s.words) && s.words.length >= 3
        );
      }
      break;

    case "sorting":
      // Удаляем категории с менее чем 2 элементами
      if (settings.categories && settings.items) {
        const categoryCounts: Record<string, number> = {};
        settings.items.forEach((item: any) => {
          categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
        });
        const validCategories = Object.keys(categoryCounts).filter(cat => categoryCounts[cat] >= 2);
        settings.categories = settings.categories.filter((cat: string) => validCategories.includes(cat));
        settings.items = settings.items.filter((item: any) => validCategories.includes(item.category));
      }
      break;

    case "quiz":
      if (Array.isArray(settings.questions)) {
        const norm = (s: any) => String(s ?? "").toLowerCase().trim().replace(/[.,!?;:'"«»„""\-–—()[\]{}]/g, "").replace(/\s+/g, " ");
        settings.questions = settings.questions
          .map((q: any) => {
            if (!q || !Array.isArray(q.options) || !q.correct) return null;
            // Dedupe options preserving order
            const seen = new Set<string>();
            q.options = q.options
              .map((o: any) => (typeof o === "string" ? o : String(o ?? "")).trim())
              .filter((o: string) => {
                if (!o) return false;
                const k = norm(o);
                if (seen.has(k)) return false;
                seen.add(k);
                return true;
              });
            const correctStr = String(q.correct).trim();
            const correctNorm = norm(correctStr);
            const matchIdx = q.options.findIndex((o: string) => norm(o) === correctNorm);
            if (matchIdx === -1) {
              // Inject the correct answer as an option so the quiz remains solvable
              q.options.push(correctStr);
              // Cap at 6 options, but never drop the correct one
              if (q.options.length > 6) {
                q.options = [correctStr, ...q.options.filter((o: string) => norm(o) !== correctNorm).slice(0, 5)];
              }
            } else {
              // Normalize correct to exactly match the option text
              q.correct = q.options[matchIdx];
            }
            if (q.options.length < 2) return null;
            return q;
          })
          .filter(Boolean);
      }
      break;
  }


  return settings;
}
