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
  transcription: z.string().max(200).nullish(),
  example_sentence: z.string().max(500).nullish(),
  difficulty: z.string().max(10).nullish(),
});

const miniCourseRequestSchema = z.object({
  words: z.array(wordSchema).min(1, "At least one word is required").max(200, "Maximum 200 words allowed"),
  targetLanguage: z.string().min(2).max(100),
  targetLanguageCode: z.string().max(20).nullish(),
  languageProfileId: z.string().uuid().nullish(),
  moduleId: z.string().uuid().nullish(),
  courseId: z.string().uuid().nullish(),
  nativeLanguage: z.string().max(100).optional().default("русский"),
  learnerLevel: z.enum(['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']).optional().default('A1'),
  learnerAge: z.enum(['preschool', 'primary', 'teens', 'adults', '4-6', '7-10', '11-14', '15-18', 'adult']).optional().default('adults'),
  lessonCount: z.number().int().min(1).max(10).optional().default(3),
  focusSkill: z.enum(['vocabulary', 'grammar', 'mixed']).optional().default('vocabulary'),
  targetSkills: z.array(z.string()).optional().default(['Vocabulary']),
  communicativeGoal: z.string().max(500).optional(),
});

const METHODOLOGY_SYSTEM_PROMPT = `Ты — AI-методист и разработчик учебных материалов для изучения языков.

МЕТОДОЛОГИЧЕСКИЕ ПРИНЦИПЫ (СТРОГО соблюдать):

1. ЭТАПЫ ФОРМИРОВАНИЯ НАВЫКОВ (обязательная прогрессия в каждом уроке):
   • Ориентировочный (языковые упражнения): введение, показ образца, семантизация
     → Упражнения: flashcards, match_pairs, match_arrows
   • Стабилизационный (условно-речевые): тренировка от простого к сложному
     → Упражнения: fill_blanks, missing_letters, sorting, quiz, tictactoe
   • Совершенствование (речевые): применение в коммуникации
     → Упражнения: word_order, translation, blaster, plane

2. ДОСТУПНЫЕ ТИПЫ УПРАЖНЕНИЙ И ИГР:
   
   ЯЗЫКОВЫЕ (рецептивные) - для НАЧАЛА урока:
   • "flashcards" - карточки для запоминания (слово → перевод)
   • "match_pairs" - игра "Найди пару" (переворачивающиеся карточки)
   • "match_arrows" - соединение стрелками (слово ↔ перевод)
   
   УСЛОВНО-РЕЧЕВЫЕ (репродуктивные) - для СЕРЕДИНЫ урока:
   • "fill_blanks" - заполнение пропусков в предложениях
   • "missing_letters" - восстановление слов с пропущенными буквами
   • "sorting" - распределение слов по категориям
   • "quiz" - выбор правильного варианта из нескольких
   • "tictactoe" - крестики-нолики (перевод слова для хода)
   
   РЕЧЕВЫЕ (продуктивные) - для КОНЦА урока:
   • "word_order" - составление предложений из слов
   • "translation" - перевод предложений
   • "blaster" - игра-бластер (быстрый выбор правильного перевода)
   • "plane" - игра-самолёт (уклонение от астероидов с правильным переводом)

3. СТРУКТУРА КАЖДОГО УРОКА (КРИТИЧНО — соблюдать порядок!):
   • 5-7 упражнений с ОБЯЗАТЕЛЬНОЙ прогрессией сложности
   • Первые 4-5: ТОЛЬКО запоминание формы и значения (flashcards, match_pairs, match_arrows, missing_letters, quiz на значение)
   • Последние 1-2: контекстные (fill_blanks, word_order, translation) или игровые (blaster, plane)
   • Контекстные упражнения ЗАПРЕЩЕНЫ до закрепления формы!

4. ФОРМАТ SETTINGS ДЛЯ КАЖДОГО ТИПА:

flashcards:
{
  "cards": [{"word": "слово", "translation": "перевод", "hint": "подсказка"}]
}

match_pairs:
{
  "pairs": [{"word": "слово", "translation": "перевод"}]
}

match_arrows:
{
  "pairs": [{"left": "слово", "right": "перевод"}]
}

fill_blanks (ДВА РЕЖИМА — ОБЯЗАТЕЛЬНО указывай "mode"):
  • mode="choose" — выбор из 3-4 готовых вариантов (options). Используется при ПЕРВОМ знакомстве со словом.
  • mode="type"   — ввод ответа вручную. Используется на ПОВТОРЕНИИ уже изученных слов (review_words).
{
  "mode": "choose",
  "sentences": [{
    "text": "Предложение с ___ пропуском",
    "answer": "ответ",
    "hint": "подсказка",
    "options": ["ответ", "дистрактор1", "дистрактор2", "дистрактор3"]
  }]
}
// Для mode="type" поле "options" не требуется.

missing_letters:
{
  "words": [{"word": "слово", "translation": "перевод"}],
  "hidePercentage": 30
}

sorting:
{
  "categories": ["Категория1", "Категория2"],
  "items": [{"text": "элемент", "category": "Категория1"}]
}

quiz:
{
  "questions": [{"question": "Вопрос?", "correct": "ответ", "options": ["ответ", "неверно1", "неверно2"]}]
}

word_order:
{
  "sentences": [{"words": ["Это", "предложение", "из", "слов"], "translation": "Подсказка перевод"}]
}

translation:
{
  "sourceLanguage": "русский",
  "targetLanguage": "изучаемый",
  "pairs": [{"source": "Исходное", "target": "Перевод"}]
}

blaster:
{
  "pairs": [{"word": "слово", "translation": "перевод"}]
}

tictactoe:
{
  "pairs": [{"word": "слово", "translation": "перевод"}]
}
(требуется минимум 9 пар слов для игры)

plane:
{
  "pairs": [{"word": "слово", "translation": "перевод"}]
}

5. ОГРАНИЧЕНИЯ:
   • Количество новых слов на урок задаётся ВОЗРАСТОМ ученика (см. блок ограничений по возрасту), а не уровнем языка
   • Слова из предыдущих уроков повторяются в последующих
   • Упражнения должны использовать ТОЛЬКО слова из new_words и review_words урока
   • Размер упражнения фиксирован: не больше 6-7 элементов, для детей до подросткового возраста — не больше 4 (игры — исключение)
   • Если пользователь загрузил свой текст/примеры — контекст берётся из его предложений, а не выдумывается

6. ПРАВИЛА ЗАПОМИНАНИЯ ФОРМЫ (КРИТИЧНО):
   • Первые 4-5 упражнений урока должны быть ИСКЛЮЧИТЕЛЬНО на запоминание формы и значения слова
   • Это значит: flashcards, match_pairs, match_arrows, missing_letters, quiz (значение)
   • Контекстные упражнения (fill_blanks, word_order, translation) — ТОЛЬКО после 4-5 упражнений на форму
   • Не внедрять слово в контекст, пока ученик не запомнил его форму и значение

7. УРОВНИ A1 И A2 — УПРОЩЁННЫЙ КОНТЕКСТ:
   • Для уровней A1 и A2 контекст в упражнениях translation, word_order и fill_blanks должен быть МАКСИМАЛЬНО ПРОСТЫМ
   • Используй только базовую лексику и простые грамматические структуры (SVO, настоящее время)
   • Избегай сложных конструкций, придаточных предложений, пассивного залога
   • Предложения для A1: 3-5 слов, для A2: 4-7 слов

8. ЗАПРЕТ СКЛОНЕНИЯ В КОНТЕКСТЕ:
   • В упражнениях с контекстом (fill_blanks, word_order, translation) целевые слова должны использоваться в НАЧАЛЬНОЙ ФОРМЕ
   • НЕ склонять целевые слова по падежам, числам, родам в контексте
   • Если язык требует согласования, строить предложение так, чтобы целевое слово было в номинативе/словарной форме

9. ГРАММАТИЧЕСКАЯ ВЕРИФИКАЦИЯ:
   • Перед выводом каждого предложения проверь его грамматическую правильность
   • Убедись, что порядок слов соответствует нормам целевого языка
   • Проверь согласование подлежащего и сказуемого
   • Убедись, что предложения звучат естественно для носителя

Отвечай ТОЛЬКО валидным JSON без markdown-разметки.`;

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
    const rateLimitResponse = await checkRateLimit(user.id, "generate-mini-course", corsHeaders);
    if (rateLimitResponse) return rateLimitResponse;

    const rawBody = await req.json();
    
    const validationResult = miniCourseRequestSchema.safeParse(rawBody);
    if (!validationResult.success) {
      console.log("Validation error:", validationResult.error.errors);
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validationResult.error.errors[0]?.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { words, targetLanguage, nativeLanguage, learnerLevel, learnerAge, lessonCount, focusSkill, targetSkills, communicativeGoal, targetLanguageCode, languageProfileId, moduleId, courseId } = validationResult.data;

    const engineStart = Date.now();
    let pedagogicalSpec: Record<string, unknown> | null = null;
    let engineMeta: Record<string, unknown> | null = null;
    try {
      const engineResp = await fetch(`${supabaseUrl}/functions/v1/pedagogical-engine`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({
          targetLanguage,
          nativeLanguage,
          learnerLevel,
          learnerAge,
          lessonCount,
          wordCount: words.length,
          focusSkill,
          targetSkills,
          communicativeGoal,
          sampleWords: words.slice(0, 15).map(w => ({ word: w.word, translation: w.translation })),
        }),
      });
      if (engineResp.ok) {
        const j = await engineResp.json();
        pedagogicalSpec = j.spec ?? null;
        engineMeta = j.meta ?? null;
        console.log(`Pedagogical engine spec built in ${Date.now() - engineStart}ms`);
      } else {
        const t = await engineResp.text();
        console.warn("Pedagogical engine failed, falling back to prompt-only:", engineResp.status, t.substring(0, 200));
      }
    } catch (engineErr) {
      console.warn("Pedagogical engine call error:", engineErr);
    }

    // Check for prompt injection in word data
    const textsToCheck = [
      targetLanguage, nativeLanguage,
      ...words.flatMap(w => [w.word, w.translation, w.example_sentence].filter(Boolean))
    ] as string[];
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

    // === Профили уровня и возраста ===
    // ВАЖНО: объём новых слов и размер упражнений зависят от ВОЗРАСТА (память/внимание),
    // а не от уровня владения языком. Уровень отвечает за грамматику и длину предложений.
    const LEVEL_PROFILES: Record<string, { sentenceLen: string; grammar: string; hardCapNewPerLesson?: number }> = {
      A0: { sentenceLen: "1-3 слова", grammar: "без грамматики: только отдельные слова и готовые фразы-клише", hardCapNewPerLesson: 5 },
      A1: { sentenceLen: "3-5 слов", grammar: "только настоящее время, простое SVO", hardCapNewPerLesson: 6 },
      A2: { sentenceLen: "4-7 слов", grammar: "+ прошедшее время, простые планы, сравнение" },
      B1: { sentenceLen: "6-10 слов", grammar: "+ причинно-следственные связи, мнение, условное" },
      B2: { sentenceLen: "8-14 слов", grammar: "+ пассив, фразовые глаголы, оттенки смысла" },
      C1: { sentenceLen: "естественная длина", grammar: "все конструкции + идиомы, стиль" },
      C2: { sentenceLen: "естественная длина", grammar: "свободное владение, нюансы, регистр" },
    };
    // maxNewPerLesson и maxElements — по возрасту.
    // maxElements: до подростков — максимум 4 элемента в упражнении, дальше — 6-7 (игры не ограничиваем).
    const AGE_PROFILES: Record<string, { allowed: string[]; forbidden: string[]; gamesMin: number; tone: string; themes: string; maxNewPerLesson: number; maxElements: number }> = {
      preschool: {
        allowed: ["flashcards", "match_pairs", "match_arrows"],
        forbidden: ["fill_blanks", "word_order", "translation", "quiz", "sorting", "missing_letters", "tictactoe", "plane", "blaster"],
        gamesMin: 3,
        tone: "Очень короткие инструкции, максимально просто.",
        themes: "животные, цвета, игрушки, семья, еда — без абстракций",
        maxNewPerLesson: 4,
        maxElements: 4,
      },
      primary: {
        allowed: ["flashcards", "match_pairs", "match_arrows", "missing_letters", "quiz", "word_order", "blaster", "plane"],
        forbidden: ["translation", "sorting", "fill_blanks", "tictactoe"],
        gamesMin: 2,
        tone: "Игровой сюжет, приключения, достижения.",
        themes: "школа, друзья, спорт, супергерои, приключения",
        maxNewPerLesson: 5,
        maxElements: 4,
      },
      teens: {
        allowed: ["flashcards", "match_pairs", "match_arrows", "missing_letters", "quiz", "sorting", "fill_blanks", "word_order", "translation", "blaster", "tictactoe", "plane"],
        forbidden: [],
        gamesMin: 1,
        tone: "Динамичный, с элементами вызова.",
        themes: "музыка, технологии, спорт, интересы, соцсети",
        maxNewPerLesson: 8,
        maxElements: 6,
      },
      adults: {
        allowed: ["flashcards", "match_pairs", "match_arrows", "missing_letters", "quiz", "sorting", "fill_blanks", "word_order", "translation", "blaster", "tictactoe", "plane"],
        forbidden: [],
        gamesMin: 1,
        tone: "Практичный, деловой.",
        themes: "работа, путешествия, документы, повседневные дела",
        maxNewPerLesson: 10,
        maxElements: 7,
      },
    };
    // Legacy age codes stored before the onboarding alignment.
    const LEGACY_AGE: Record<string, string> = {
      "4-6": "preschool",
      "7-10": "primary",
      "11-14": "teens",
      "15-18": "teens",
      adult: "adults",
    };
    const normalizedAge = LEGACY_AGE[learnerAge] ?? learnerAge;
    const levelProf = LEVEL_PROFILES[learnerLevel] || LEVEL_PROFILES.A1;
    const ageProf = AGE_PROFILES[normalizedAge] || AGE_PROFILES.adults;
    // Возраст задаёт лимит, очень низкие уровни лишь дополнительно его сужают.
    const maxNewPerLesson = Math.min(
      ageProf.maxNewPerLesson,
      levelProf.hardCapNewPerLesson ?? ageProf.maxNewPerLesson,
    );
    const maxElements = ageProf.maxElements;
    const GAME_TYPES = new Set(["match_pairs", "blaster", "plane", "tictactoe"]);


    // === Детерминированное распределение слов по урокам ===
    // Лимит новых слов на урок задаётся ВОЗРАСТОМ (maxNewPerLesson).
    // Остаток НЕ сваливается в последний урок — он распределяется равномерно (round-robin),
    // чтобы не ломать лимит в одном уроке сильнее, чем в остальных.
    const distribution: { lesson: number; new_words: string[]; review_words: string[] }[] = [];
    let distributionOverflow = 0;
    {
      const even = Math.ceil(words.length / lessonCount);
      const perLesson = Math.min(even, maxNewPerLesson);
      const sizes = new Array(lessonCount).fill(0).map(() => perLesson);
      let remaining = words.length - perLesson * lessonCount;
      distributionOverflow = Math.max(0, remaining);
      // равномерно раскидываем остаток по кругу
      let idx = 0;
      while (remaining > 0) {
        sizes[idx % lessonCount] += 1;
        remaining -= 1;
        idx += 1;
      }
      let cursor = 0;
      for (let i = 0; i < lessonCount; i++) {
        const chunk = words.slice(cursor, cursor + sizes[i]).map(w => w.word);
        cursor += sizes[i];
        const prev = i > 0 ? distribution[i - 1].new_words : [];
        const review = prev.slice(-Math.min(3, prev.length));
        distribution.push({ lesson: i + 1, new_words: chunk, review_words: review });
      }
      if (distributionOverflow > 0) {
        console.warn(
          `Word distribution overflow: ${words.length} words vs limit ${maxNewPerLesson}/lesson × ${lessonCount} lessons`,
        );
      }
    }

    const distributionBlock = distribution
      .map(d => `Урок ${d.lesson}: new_words=[${d.new_words.map(w => `"${w}"`).join(", ")}] review_words=[${d.review_words.map(w => `"${w}"`).join(", ")}]`)
      .join("\n");

    const wordsText = words.map((w, i) => 
      `${i + 1}. "${w.word}" = "${w.translation}"${w.transcription ? ` [${w.transcription}]` : ''}${w.example_sentence ? ` — Пример: ${w.example_sentence}` : ''}`
    ).join('\n');

    // Готовые предложения пользователя — приоритетный источник контекста
    const providedSentences = words
      .filter(w => w.example_sentence && w.example_sentence.trim().length > 0)
      .map(w => `"${w.word}" → ${w.example_sentence!.trim()}`);
    const sentencesBlock = providedSentences.length
      ? `
=== ГОТОВЫЕ ПРЕДЛОЖЕНИЯ ПОЛЬЗОВАТЕЛЯ (ПРИОРИТЕТ!) ===
Пользователь загрузил свой материал. Для контекстных упражнений (fill_blanks, word_order, translation)
ОБЯЗАТЕЛЬНО используй эти предложения, а НЕ придумывай свои.
Придумывать новое предложение можно ТОЛЬКО если для слова здесь предложения нет.
${providedSentences.join("\n")}
=== КОНЕЦ ГОТОВЫХ ПРЕДЛОЖЕНИЙ ===
`
      : "";

    const ageConstraintsBlock = `
=== ЖЁСТКИЕ ОГРАНИЧЕНИЯ ПО ВОЗРАСТУ "${normalizedAge}" ===
Тон: ${ageProf.tone}
Темы: ${ageProf.themes}
РАЗРЕШЕНЫ ТОЛЬКО эти типы упражнений: ${ageProf.allowed.join(", ")}
${ageProf.forbidden.length ? `КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНЫ: ${ageProf.forbidden.join(", ")} — не используй ни в одном уроке!` : ""}
Минимум игр (match_pairs/blaster/tictactoe/plane) на урок: ${ageProf.gamesMin}
Максимум НОВЫХ слов на урок: ${maxNewPerLesson} (объём определяется возрастом, а не уровнем языка)
Максимум элементов в ОДНОМ упражнении: ${maxElements} (игры match_pairs/blaster/plane/tictactoe — исключение)
=== КОНЕЦ ОГРАНИЧЕНИЙ ПО ВОЗРАСТУ ===
`;

    const levelConstraintsBlock = `
=== ЖЁСТКИЕ ОГРАНИЧЕНИЯ ПО УРОВНЮ "${learnerLevel}" ===
Уровень отвечает ТОЛЬКО за язык (грамматика, длина фраз), не за объём материала.
Длина предложений в контекстных упражнениях: ${levelProf.sentenceLen}
Допустимая грамматика: ${levelProf.grammar}
Если уровень A0/A1/A2 — НИКАКИХ сложных времён, придаточных, пассива, идиом.
=== КОНЕЦ ОГРАНИЧЕНИЙ ПО УРОВНЮ ===
`;

    const focusBlock = `
=== ФОКУС КУРСА: ${focusSkill === 'vocabulary' ? 'ЛЕКСИКА' : focusSkill === 'grammar' ? 'ГРАММАТИКА' : 'СМЕШАННЫЙ'} ===
${focusSkill === 'grammar'
  ? `• Основа урока — отработка грамматической формы на изучаемых словах.
• Больше упражнений word_order, fill_blanks, sorting (по грамматическим категориям); меньше чистых карточек.
• В каждом уроке явно указывай в "goal" отрабатываемую грамматическую структуру.`
  : focusSkill === 'mixed'
    ? `• Половина упражнений — лексика (форма/значение), половина — грамматическая форма в контексте.`
    : `• Основа — узнавание и запоминание лексики; грамматика только как опора для контекста.`}
=== КОНЕЦ ФОКУСА ===
`;

    // === Политика режима fill_blanks — по СТЕПЕНИ ОСВОЕНИЯ слова, не по уровню CEFR ===
    const isKid = normalizedAge === "preschool" || normalizedAge === "primary";

    const modePolicyBlock = `
=== ПОЛИТИКА ВЫБОРА РЕЖИМА УПРАЖНЕНИЙ (fill_blanks) ===
Каждый fill_blanks ОБЯЗАН иметь поле "mode" со значением "choose" или "type".
Режим зависит ТОЛЬКО от степени освоения слова, а НЕ от уровня владения языком:

1) ПЕРВОЕ знакомство со словом (слово входит в new_words этого урока) → mode="choose".
2) ПОВТОРНАЯ работа со словом (слово входит в review_words, т.е. уже изучалось в предыдущем уроке) → mode="type".
3) Если в одном уроке два fill_blanks: первый (на new_words) — "choose", второй (на review_words) — "type".
4) Урок 1 всегда только "choose" — слова ещё не освоены.
${isKid ? '5) Дети 4-10 лет: ТОЛЬКО mode="choose" во всех уроках, ручной ввод запрещён.' : '5) Начиная со 2-го урока используй "type" на уже пройденных словах — это основной способ закрепления.'}

ОБЯЗАТЕЛЬНО:
   • Для mode="choose" заполняй "options" (3-4 варианта, включая правильный). Дистракторы — правдоподобные слова того же класса.
   • Для mode="type" поле "options" не добавляй.
   • Предложения бери из блока ГОТОВЫЕ ПРЕДЛОЖЕНИЯ ПОЛЬЗОВАТЕЛЯ, если он есть.
=== КОНЕЦ ПОЛИТИКИ РЕЖИМОВ ===
`;


    // Компактная выжимка спецификации — только то, что реально влияет на генерацию
    const compactSpec = pedagogicalSpec
      ? {
          course_plan: (pedagogicalSpec as any).course_plan,
          lessons_spec: Array.isArray((pedagogicalSpec as any).lessons_spec)
            ? (pedagogicalSpec as any).lessons_spec.map((ls: any) => ({
                lesson_number: ls.lesson_number,
                title: ls.title,
                goal: ls.goal,
                communicative_situation: ls.communicative_situation,
                planned_activities: (ls.planned_activities || []).map((a: any) => ({
                  order: a.order, type: a.type, stage: a.stage, target_element_count: a.target_element_count,
                })),
              }))
            : undefined,
        }
      : null;

    const specBlock = compactSpec
      ? `\n\n=== МЕТОДИЧЕСКИЙ ПЛАН (следуй по типам и порядку упражнений) ===
${JSON.stringify(compactSpec)}
=== КОНЕЦ ПЛАНА ===\n`
      : "";

    const userPrompt = `Создай структурированный мини-курс из ${lessonCount} уроков для изучения ${targetLanguage}.
${specBlock}
${ageConstraintsBlock}
${levelConstraintsBlock}
${focusBlock}
${modePolicyBlock}
${sentencesBlock}
ВХОДНЫЕ ДАННЫЕ:
Уровень ученика: ${learnerLevel}
Возраст: ${normalizedAge}
Родной язык: ${nativeLanguage}
Фокус: ${focusSkill === 'vocabulary' ? 'лексика' : focusSkill === 'grammar' ? 'грамматика' : 'смешанный'}
Целевой язык: ${targetLanguage}

СЛОВА ДЛЯ ИЗУЧЕНИЯ (всего ${words.length}):
${wordsText}

КРИТИЧЕСКИ ВАЖНО:
• В массивах "new_words" и "review_words" используй ТОЧНО те написания слов, которые указаны выше (с учётом регистра и диакритических знаков)!
• НЕ исправляй орфографию и НЕ добавляй/убирай буквы. Если во входных данных слово "syöda", пиши ИМЕННО "syöda", а не "syödä".
• Копируй слова БУКВА В БУКВУ из списка выше.

ФИКСИРОВАННОЕ РАСПРЕДЕЛЕНИЕ СЛОВ ПО УРОКАМ (ОБЯЗАТЕЛЬНО СОБЛЮДАТЬ ТОЧНО!):
${distributionBlock}

ТРЕБОВАНИЯ К СТРУКТУРЕ:
1. В КАЖДОМ уроке поля "new_words" и "review_words" ДОЛЖНЫ содержать ИМЕННО те слова, которые указаны в распределении выше (буква в букву, ничего не добавляй и не пропускай).
2. Все ${words.length} слов ОБЯЗАНЫ быть задействованы. Ни одно слово не может быть пропущено.
3. Каждый урок должен иметь 5-7 упражнений с ПРОГРЕССИЕЙ:
   - ПЕРВЫЕ 4-5: только форма/значение (flashcards, match_pairs, match_arrows, missing_letters, quiz на значение)
   - ПОСЛЕ этого: контекстные (fill_blanks, word_order, translation) или игровые
4. Используй РАЗНООБРАЗНЫЕ типы упражнений в уроке. Режим fill_blanks выбирай СТРОГО по ПОЛИТИКЕ ВЫБОРА РЕЖИМА выше (new_words → "choose", review_words → "type").
5. В каждом упражнении (кроме игр match_pairs/blaster/plane/tictactoe) — НЕ БОЛЬШЕ ${maxElements} элементов.
6. НЕ склоняй целевые слова в контекстных упражнениях.
7. Обязательно включи хотя бы одну игру в каждый урок.
8. TICTACTOE требует ≥9 пар — назначай только в уроки, где new_words+review_words≥9 (иначе не используй).
9. В упражнениях используй ТОЛЬКО слова из new_words+review_words соответствующего урока.
10. Если есть блок ГОТОВЫЕ ПРЕДЛОЖЕНИЯ ПОЛЬЗОВАТЕЛЯ — контекст берётся ОТТУДА, а не выдумывается.


ФОРМАТ ОТВЕТА (ТОЛЬКО JSON):
{
  "course_overview": {
    "target_language": "${targetLanguage}",
    "native_language": "${nativeLanguage}",
    "learner_level": "${learnerLevel}",
    "total_words": ${words.length},
    "lesson_count": ${lessonCount},
    "main_focus": "лексический"
  },
  "lessons": [
    {
      "lesson_number": 1,
      "title": "Название урока",
      "goal": "После урока ученик сможет...",
      "new_words": ["слово1", "слово2"],
      "review_words": [],
      "activities": [
        {
          "order": 1,
          "type": "flashcards",
          "title": "Знакомство со словами",
          "stage": "language",
          "settings": {
            "cards": [
              {"word": "слово", "translation": "перевод", "hint": "подсказка"}
            ]
          }
        },
        {
          "order": 2,
          "type": "match_pairs",
          "title": "Найди пары",
          "stage": "language",
          "settings": {
            "pairs": [
              {"word": "слово", "translation": "перевод"}
            ]
          }
        },
        {
          "order": 3,
          "type": "fill_blanks",
          "title": "Заполни пропуски",
          "stage": "semi-communicative",
          "settings": {
            "mode": "choose",
            "sentences": [
              {"text": "Предложение с ___ пропуском", "answer": "ответ", "hint": "подсказка", "options": ["ответ", "дистрактор1", "дистрактор2", "дистрактор3"]}
            ]
          }
        },
        {
          "order": 4,
          "type": "quiz",
          "title": "Проверь себя",
          "stage": "semi-communicative",
          "settings": {
            "questions": [
              {"question": "Что значит слово?", "correct": "перевод", "options": ["перевод", "неверно1", "неверно2"]}
            ]
          }
        },
        {
          "order": 5,
          "type": "blaster",
          "title": "Космический бластер",
          "stage": "communicative",
          "settings": {
            "pairs": [
              {"word": "слово", "translation": "перевод"}
            ]
          }
        }
      ]
    }
  ]
}

ВАЖНО: 
- Поле "activities" заменяет старое "exercises"
- Каждая activity должна иметь корректные settings согласно типу
- settings должны использовать ТОЛЬКО слова из new_words и review_words этого урока
- Создавай осмысленные предложения для fill_blanks и word_order используя примеры из входных данных`;

    console.log("Generating mini-course:", {
      targetLanguage,
      learnerLevel,
      wordCount: words.length,
      lessonCount
    });

    const { profile: langProfile, profileId, source: profileSource } = await resolveLanguageProfile({
      profileId: languageProfileId,
      moduleId,
      courseId,
      code: targetLanguageCode,
      name: targetLanguage,
    });
    const grammarContract = await buildFullContract(langProfile);
    const systemPromptWithContract = `${grammarContract}\n\n${METHODOLOGY_SYSTEM_PROMPT}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPromptWithContract },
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

    let course;
    try {
      const cleanContent = content
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .trim();

      course = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError);
      console.error("Content was:", content.substring(0, 500));
      throw new Error("Failed to parse AI response as JSON");
    }

    // Validate and normalize the response
    if (course.lessons) {
      course.lessons = course.lessons.map((lesson: any, lessonIndex: number) => {
        // Convert old 'exercises' format to new 'activities' format if needed
        if (lesson.exercises && !lesson.activities) {
          lesson.activities = lesson.exercises.map((ex: any, exIndex: number) => ({
            order: exIndex + 1,
            type: mapExerciseType(ex.exercise_type || ex.type),
            title: ex.instruction || ex.title || `Упражнение ${exIndex + 1}`,
            stage: mapStage(ex.difficulty_within_lesson || 'practice'),
            settings: ex.content || ex.settings || {}
          }));
          delete lesson.exercises;
        }
        
        // Ensure activities have proper order
        if (lesson.activities) {
          lesson.activities = lesson.activities.map((act: any, actIndex: number) => ({
            ...act,
            order: act.order || actIndex + 1
          }));

          // Post-process: ensure tictactoe has at least 9 pairs
          lesson.activities = lesson.activities.map((act: any) => {
            if (act.type === 'tictactoe' && act.settings?.pairs) {
              const currentPairs = act.settings.pairs;
              if (currentPairs.length < 9 && lessonIndex > 0) {
                const prevLesson = course.lessons[lessonIndex - 1];
                const prevWords = [
                  ...(prevLesson.new_words || []),
                  ...(prevLesson.review_words || []),
                ];
                const existingWords = new Set(currentPairs.map((p: any) => p.word));
                const supplementPairs: any[] = [];
                for (const pw of prevWords) {
                  if (currentPairs.length + supplementPairs.length >= 9) break;
                  if (existingWords.has(pw)) continue;
                  const found = words.find((w: any) => w.word === pw);
                  if (found) {
                    supplementPairs.push({ word: found.word, translation: found.translation });
                    existingWords.add(pw);
                  }
                }
                if (supplementPairs.length > 0) {
                  console.log(`TicTacToe lesson ${lessonIndex + 1}: supplemented ${supplementPairs.length} words from previous lesson`);
                }
                act.settings.pairs = [...currentPairs, ...supplementPairs];
              }
            }
            return act;
          });
        }
        
        return lesson;
      });

      // === ЖЁСТКОЕ СЕРВЕРНОЕ ПРИВЕДЕНИЕ К ОГРАНИЧЕНИЯМ (модель могла нарушить промпт) ===
      const ELEMENT_KEYS = ["cards", "pairs", "sentences", "words", "items", "questions"];
      const forbidden = new Set(ageProf.forbidden);

      course.lessons = course.lessons.map((lesson: any) => {
        if (!Array.isArray(lesson.activities)) return lesson;
        const reviewSet = new Set<string>(lesson.review_words || []);
        let fillBlanksSeen = 0;

        lesson.activities = lesson.activities
          // 1. Запрещённые по возрасту типы удаляем
          .filter((act: any) => {
            if (forbidden.has(act.type)) {
              console.warn(`Removed forbidden activity "${act.type}" for age ${normalizedAge}`);
              return false;
            }
            return true;
          })
          .map((act: any) => {
            const s = act.settings || {};

            // 2. Размер упражнения: фиксированный лимит по возрасту (игры не режем)
            if (!GAME_TYPES.has(act.type)) {
              for (const key of ELEMENT_KEYS) {
                if (Array.isArray(s[key]) && s[key].length > maxElements) {
                  s[key] = s[key].slice(0, maxElements);
                }
              }
            }

            // 3. Режим fill_blanks: по освоенности слова, а не по уровню
            if (act.type === "fill_blanks") {
              fillBlanksSeen += 1;
              const answers: string[] = Array.isArray(s.sentences)
                ? s.sentences.map((x: any) => String(x?.answer ?? ""))
                : [];
              const allReviewed = answers.length > 0 && answers.every(a => reviewSet.has(a));
              let mode: "choose" | "type";
              if (isKid) {
                mode = "choose";
              } else if (lesson.lesson_number === 1) {
                mode = "choose";
              } else if (allReviewed || fillBlanksSeen > 1) {
                mode = "type";
              } else {
                mode = "choose";
              }
              s.mode = mode;
              if (mode === "type" && Array.isArray(s.sentences)) {
                s.sentences = s.sentences.map((x: any) => {
                  const { options: _drop, ...rest } = x || {};
                  return rest;
                });
              }
              if (mode === "choose" && Array.isArray(s.sentences)) {
                // без options упражнение неиграбельно — добавляем дистракторы из слов урока
                const pool = [...(lesson.new_words || []), ...(lesson.review_words || [])];
                s.sentences = s.sentences.map((x: any) => {
                  if (Array.isArray(x?.options) && x.options.length >= 2) return x;
                  const distractors = pool.filter((p: string) => p !== x?.answer).slice(0, 3);
                  return { ...x, options: [x?.answer, ...distractors].filter(Boolean) };
                });
              }
            }

            act.settings = s;
            return act;
          })
          .map((act: any, i: number) => ({ ...act, order: i + 1 }));

        return lesson;
      });
    }


    // === Quality Self-Review + логирование — в ФОН, не блокируем ответ ===
    const backgroundTask = (async () => {
      const qualityReport = await runQualitySelfReview({
        course,
        pedagogicalSpec,
        learnerLevel,
        learnerAge,
        targetLanguage,
        apiKey: LOVABLE_API_KEY,
      }).catch((err) => {
        console.warn("Quality self-review failed:", err);
        return null;
      });

      const { error: logErr } = await supabase
        .from("pedagogical_engine_logs")
        .insert({
          user_id: user.id,
          function_name: "generate-mini-course",
          request_context: {
            targetLanguage, nativeLanguage, learnerLevel, learnerAge,
            lessonCount, wordCount: words.length, focusSkill, targetSkills, communicativeGoal,
          },
          pedagogical_spec: pedagogicalSpec,
          quality_report: qualityReport,
          quality_passed: qualityReport ? qualityReport.passed === true : null,
          ai_model: "google/gemini-2.5-flash",
          duration_ms: engineMeta && typeof engineMeta.duration_ms === "number"
            ? (engineMeta.duration_ms as number)
            : null,
        });
      if (logErr) console.warn("Failed to write pedagogical log:", logErr.message);
    })();

    // @ts-ignore - EdgeRuntime доступен в Supabase Edge Functions
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime.waitUntil) {
      // @ts-ignore
      EdgeRuntime.waitUntil(backgroundTask);
    }

    return new Response(JSON.stringify({
      ...course,
      languageProfileId: profileId,
      profileUsed: !!profileId,
      profileSource,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in generate-mini-course:", error);
    return new Response(JSON.stringify({
      error: "Unknown error"
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// Helper function to map exercise types to block types
function mapExerciseType(type: string): string {
  const mapping: Record<string, string> = {
    'recognition': 'flashcards',
    'matching': 'match_pairs',
    'fill-blank': 'fill_blanks',
    'transformation': 'word_order',
    'production': 'translation',
    'quiz': 'quiz'
  };
  return mapping[type] || type;
}

// Helper function to map difficulty stages
function mapStage(difficulty: string): string {
  const mapping: Record<string, string> = {
    'intro': 'language',
    'practice': 'semi-communicative',
    'apply': 'communicative'
  };
  return mapping[difficulty] || difficulty;
}

// === Pedagogical Quality Self-Review ===
// Runs a lightweight AI pass that checks the generated course against
// the methodological principles. Its output is logged for methodists to
// analyze and improve prompts; it never blocks the user response.
async function runQualitySelfReview(params: {
  course: any;
  pedagogicalSpec: Record<string, unknown> | null;
  learnerLevel: string;
  learnerAge: string;
  targetLanguage: string;
  apiKey: string;
}): Promise<{ passed: boolean; score: number; issues: string[]; strengths: string[] } | null> {
  const { course, pedagogicalSpec, learnerLevel, learnerAge, targetLanguage, apiKey } = params;

  const systemPrompt = `Ты — старший методист. Ты проверяешь готовый мини-курс по чек-листу:
1. Соответствие уровню CEFR
2. Соответствие возрасту
3. Объём новой информации в норме
4. Логическая последовательность (форма→значение→контекст→коммуникация)
5. Разнообразие типов упражнений (нет повторения одного типа >2 раз подряд)
6. Ранее изученное возвращается (интервальное повторение)
7. Нет слов/грамматики, которые не были подготовлены
8. Каждое задание имеет практическую ценность
9. Курс соответствует методической спецификации (если есть)

Верни ТОЛЬКО JSON: {"passed": boolean, "score": 0-10, "issues": ["..."], "strengths": ["..."]}`;

  const userPrompt = `Целевой язык: ${targetLanguage}
Уровень: ${learnerLevel}
Возраст: ${learnerAge}

${pedagogicalSpec ? `МЕТОДИЧЕСКАЯ СПЕЦИФИКАЦИЯ:\n${JSON.stringify(pedagogicalSpec).substring(0, 3000)}\n\n` : ""}СГЕНЕРИРОВАННЫЙ КУРС:
${JSON.stringify(course).substring(0, 6000)}

Проверь курс по чек-листу и верни JSON с оценкой.`;

  const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash-lite",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!resp.ok) return null;
  const data = await resp.json();
  const content = (data.choices?.[0]?.message?.content || "").replace(/```json\n?|```\n?/g, "").trim();
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    return JSON.parse(start >= 0 && end > start ? content.slice(start, end + 1) : content);
  } catch {
    return null;
  }
}
