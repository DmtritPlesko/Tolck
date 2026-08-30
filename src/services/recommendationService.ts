import { supabase } from "@/integrations/supabase/client";
import { feedService, FeedPost } from "@/services/feedService";
import {
  buildLearningProfile,
  UserLearningProfile,
} from "@/lib/learningProfile";


export interface RecommendedModule {
  post_id: string;
  module_id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  target_language: string;
  difficulty: string | null;
  age_group: string | null;
  topics: string[];
  work_format: string[] | null;
  content_type: string | null;
  word_count: number;
  lesson_count: number;
  likes_count: number;
  copies_count: number;
  score: number;
}

const MIN_SCORE = 70;

async function loadProfile(
  userId: string,
  languageCodeHint?: string | null,
): Promise<UserLearningProfile | null> {
  const [{ data: profile }, { data: roles }, { data: courses }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, proficiency_level, learning_goals, teaching_audience, teaching_format, learning_material_mode")
      .eq("id", userId)
      .maybeSingle(),

    supabase.from("user_roles").select("role").eq("user_id", userId),
    supabase
      .from("courses")
      .select("language_profile_id")
      .eq("owner_id", userId)
      .not("language_profile_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  if (!profile) return null;

  const roleCodes = (roles || []).map((r: { role: string }) => r.role);
  const role: "student" | "parent" | "teacher" = roleCodes.includes("teacher")
    ? "teacher"
    : roleCodes.includes("parent")
      ? "parent"
      : "student";

  let language: string | null = languageCodeHint ?? null;
  const profileId = courses?.[0]?.language_profile_id ?? null;
  if (!language && profileId) {
    const { data: lp } = await supabase
      .from("language_profiles")
      .select("language_code")
      .eq("id", profileId)
      .maybeSingle();
    language = lp?.language_code ?? null;
  }

  return buildLearningProfile({ profile, role, language });
}


async function findRecommendedModules(
  profile: UserLearningProfile,
  limit: number,
): Promise<RecommendedModule[]> {
  if (!profile.language) return [];
  const { data, error } = await supabase.rpc("recommend_feed_modules", {
    _language: profile.language,
    _level: profile.cefr,
    _topics: profile.topics.length ? profile.topics : null,
    _age_group: profile.ageGroup,
    _work_formats: profile.workFormats.length ? profile.workFormats : null,
    _limit: limit,
    _min_score: MIN_SCORE,
  });
  if (error) {
    console.error("recommend_feed_modules failed:", error);
    return [];
  }
  return (data || []) as RecommendedModule[];
}

/**
 * Second chance: the library may hold good modules that miss topic tags or
 * sit one level away. Better to offer those than to generate a duplicate.
 */
async function findRecommendedModulesRelaxed(
  profile: UserLearningProfile,
  limit: number,
): Promise<RecommendedModule[]> {
  if (!profile.language) return [];
  const { data, error } = await supabase.rpc("recommend_feed_modules", {
    _language: profile.language,
    _level: profile.cefr,
    _topics: null,
    _age_group: null,
    _work_formats: null,
    _limit: limit,
    _min_score: 55,
  });
  if (error) {
    console.error("recommend_feed_modules (relaxed) failed:", error);
    return [];
  }
  return (data || []) as RecommendedModule[];
}

async function ensureStarterCourse(
  userId: string,
  languageName: string,
): Promise<string | null> {
  const { data: existing } = await supabase
    .from("courses")
    .select("id")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data, error } = await supabase
    .from("courses")
    .insert({
      owner_id: userId,
      name: languageName,
      description: "Мой стартовый курс",
      cover_color: "#6366f1",
    })
    .select("id")
    .single();

  if (error) {
    console.error("Failed to create starter course:", error);
    return null;
  }
  return data.id;
}

/** Copies a feed module into the user's course and tags it as recommended. */
async function attachRecommendedModule(
  rec: RecommendedModule,
  courseId: string,
): Promise<string | null> {
  try {
    const { data: newModuleId, error } = await supabase.rpc("copy_feed_module_to_course", {
      _post_id: rec.post_id,
      _target_course_id: courseId,
    });
    if (error) throw error;
    if (!newModuleId) return null;

    await supabase
      .from("modules")
      .update({
        recommended_from_post_id: rec.post_id,
        age_group: rec.age_group,
        work_format: rec.work_format ?? [],
        content_type: rec.content_type,
      })
      .eq("id", newModuleId as string);

    return newModuleId as string;
  } catch (e) {
    console.error("Failed to attach recommended module:", e);
    return null;
  }
}

const normalizeWord = (word: string): string =>
  word.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Generates the cover image for a freshly created module (non-blocking). */
async function generateModuleCover(params: {
  moduleId: string;
  languageCode: string;
  title: string;
  topic: string;
  words: string[];
}): Promise<void> {
  try {
    const { data } = await supabase.functions.invoke("generate-cover", {
      body: {
        language: params.languageCode,
        languageName: params.title,
        topic: params.topic,
        words: params.words.slice(0, 10).map((word) => ({ word })),
      },
    });
    if (data?.imageUrl) {
      await supabase
        .from("modules")
        .update({ cover_image_url: data.imageUrl })
        .eq("id", params.moduleId);
    }
  } catch (e) {
    console.log("Starter cover generation skipped:", e);
  }
}

/**
 * Builds lessons (with exercises) out of the module words using the same
 * methodological engine as the manual mini-course generator.
 */
async function generateLessonsForModule(params: {
  moduleId: string;
  targetLanguage: string;
  targetLanguageCode?: string | null;
  level: string;
  ageGroup: string | null;
  words: Array<{
    word: string;
    translation: string;
    transcription?: string | null;
    example_sentence?: string | null;
  }>;
}): Promise<number> {
  try {
    const lessonCount = params.words.length >= 24 ? 4 : params.words.length >= 15 ? 3 : 2;

    const { data, error } = await supabase.functions.invoke("generate-mini-course", {
      body: {
        words: params.words.map((w) => ({
          word: w.word,
          translation: w.translation,
          transcription: w.transcription ?? undefined,
          example_sentence: w.example_sentence ?? undefined,
          difficulty: params.level,
        })),
        targetLanguage: params.targetLanguage,
        targetLanguageCode: params.targetLanguageCode ?? null,
        moduleId: params.moduleId,
        learnerLevel: params.level,
        learnerAge: params.ageGroup || "adult",
        lessonCount,
        focusSkill: "vocabulary",
      },
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);

    const lessons: Array<{
      title: string;
      new_words: string[];
      activities?: Array<{ type: string; title: string; settings: Record<string, unknown> }>;
    }> = data?.lessons || [];
    if (!lessons.length) return 0;

    const { data: insertedLessons, error: lessonsError } = await supabase
      .from("lessons")
      .insert(
        lessons.map((lesson, index) => ({
          module_id: params.moduleId,
          title: lesson.title,
          order_index: index,
        })),
      )
      .select("id, order_index");
    if (lessonsError) throw lessonsError;

    const lessonIdByIndex = new Map<number, string>(
      (insertedLessons || []).map((l) => [l.order_index, l.id]),
    );

    const { data: moduleWords } = await supabase
      .from("words")
      .select("id, word")
      .eq("module_id", params.moduleId);

    const wordIdByKey = new Map<string, string>();
    for (const w of moduleWords || []) {
      wordIdByKey.set(normalizeWord(w.word), w.id);
    }

    const firstLessonByWord = new Map<string, string>();
    const blocks: Array<{
      lesson_id: string;
      block_type: string;
      title: string;
      order_index: number;
      settings: unknown;
      game_type: string;
    }> = [];

    lessons.forEach((lesson, index) => {
      const lessonId = lessonIdByIndex.get(index);
      if (!lessonId) return;

      for (const text of lesson.new_words || []) {
        const wordId = wordIdByKey.get(normalizeWord(text));
        if (wordId && !firstLessonByWord.has(wordId)) {
          firstLessonByWord.set(wordId, lessonId);
        }
      }

      (lesson.activities || []).forEach((activity, actIndex) => {
        const isGame = ["blaster", "match_pairs", "tictactoe", "plane"].includes(activity.type);
        blocks.push({
          lesson_id: lessonId,
          block_type: isGame ? "game" : "exercise",
          title: activity.title,
          order_index: actIndex,
          settings: JSON.parse(JSON.stringify(activity.settings ?? {})),
          game_type: activity.type,
        });
      });
    });

    const updatesByLesson = new Map<string, string[]>();
    for (const [wordId, lessonId] of firstLessonByWord) {
      if (!updatesByLesson.has(lessonId)) updatesByLesson.set(lessonId, []);
      updatesByLesson.get(lessonId)!.push(wordId);
    }
    await Promise.all(
      Array.from(updatesByLesson.entries()).map(([lessonId, wordIds]) =>
        supabase.from("words").update({ lesson_id: lessonId }).in("id", wordIds),
      ),
    );

    if (blocks.length > 0) {
      const { error: blocksError } = await supabase.from("lesson_blocks").insert(blocks as never);
      if (blocksError) console.error("Failed to insert starter lesson blocks:", blocksError);
    }

    return insertedLessons?.length ?? 0;
  } catch (e) {
    console.error("Starter lessons generation failed:", e);
    return 0;
  }
}

async function generateStarterModule(
  profile: UserLearningProfile,
  courseId: string,
  languageName: string,
): Promise<{ moduleId: string | null; lessonCount?: number; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke("generate-starter-vocabulary", {
      body: {
        targetLanguage: languageName,
        targetLanguageCode: profile.language,
        level: profile.cefr,
        ageGroup: profile.ageGroup,
        topics: profile.topics,
        goals: profile.goals,
        wordCount: profile.starterWordCount,
      },
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);

    const words: Array<{
      word: string;
      translation: string;
      transcription?: string | null;
      example_sentence?: string | null;
      example_translation?: string | null;
    }> = data?.words || [];
    if (!words.length) return { moduleId: null, error: "Модель не вернула слова" };

    const title = data.title || `Стартовый модуль — ${languageName}`;
    const { data: module, error: moduleError } = await supabase
      .from("modules")
      .insert({
        owner_id: profile.userId,
        course_id: courseId,
        title,
        description: data.description || null,
        difficulty: profile.cefr as "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
        target_language: profile.language || languageName,
        native_language: "ru",
        topics: profile.topics,
        age_group: profile.ageGroup,
        work_format: profile.workFormats,
        content_type: "vocabulary",
      })
      .select("id")
      .single();
    if (moduleError) throw moduleError;

    const selectedWords = words.slice(0, profile.starterWordCount);

    const { error: wordsError } = await supabase.from("words").insert(
      selectedWords.map((w) => ({
        module_id: module.id,
        word: w.word,
        translation: w.translation,
        transcription: w.transcription || null,
        example_sentence: w.example_sentence || null,
        example_translation: w.example_translation || null,
        difficulty: profile.cefr as "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
      })),
    );
    if (wordsError) throw wordsError;

    // Cover + lessons in parallel: the module must arrive ready to study.
    const [, lessonCount] = await Promise.all([
      generateModuleCover({
        moduleId: module.id,
        languageCode: profile.language || "en",
        title,
        topic: data.description || profile.topics.join(", ") || title,
        words: selectedWords.map((w) => w.word),
      }),
      generateLessonsForModule({
        moduleId: module.id,
        targetLanguage: languageName,
        targetLanguageCode: profile.language,
        level: profile.cefr,
        ageGroup: profile.ageGroup,
        words: selectedWords,
      }),
    ]);

    return { moduleId: module.id, lessonCount };
  } catch (e) {
    console.error("Starter module generation failed:", e);
    return { moduleId: null, error: e instanceof Error ? e.message : "unknown" };
  }
}



export interface PersonalizationResult {
  courseId: string | null;
  recommendedCount: number;
  generated: boolean;
  awaitingUserMaterial: boolean;
  error?: string;
}

/** Max modules offered at the end of onboarding. */
export const ONBOARDING_SUGGESTION_LIMIT = 5;

export interface OnboardingResearch {
  courseId: string | null;
  posts: FeedPost[];
  languageName: string;
}

export const recommendationService = {
  loadProfile,
  findRecommendedModules,

  /**
   * Onboarding step 1: research the feed for already published modules that
   * match the learner's language / level / interests. Returns real feed posts
   * so the picker can render the exact same cards as the Feed tab.
   */
  async researchOnboardingMatches(
    userId: string,
    languageName: string,
    opts?: { languageCode?: string | null; courseId?: string | null },
  ): Promise<OnboardingResearch> {
    const profile = await loadProfile(userId, opts?.languageCode ?? null);
    const courseId = opts?.courseId ?? (await ensureStarterCourse(userId, languageName));
    if (!profile || !profile.language) return { courseId, posts: [], languageName };

    let recs = await findRecommendedModules(profile, ONBOARDING_SUGGESTION_LIMIT);
    if (recs.length === 0) {
      recs = await findRecommendedModulesRelaxed(profile, ONBOARDING_SUGGESTION_LIMIT);
    }
    if (recs.length === 0) return { courseId, posts: [], languageName };

    let posts: FeedPost[] = [];
    try {
      const all = await feedService.list([profile.language]);
      const byId = new Map(all.map((p) => [p.id, p]));
      posts = recs
        .map((r) => byId.get(r.post_id))
        .filter(Boolean)
        .slice(0, ONBOARDING_SUGGESTION_LIMIT) as FeedPost[];
    } catch (e) {
      console.error("Failed to load feed posts for onboarding picker:", e);
    }

    return { courseId, posts, languageName };
  },

  /** Copies one researched module into the learner's course. */
  async addSuggestedModule(postId: string, courseId: string): Promise<string | null> {
    try {
      const newId = await feedService.copyModule(postId, courseId);
      await supabase
        .from("modules")
        .update({ recommended_from_post_id: postId })
        .eq("id", newId);
      return newId;
    } catch (e) {
      console.error("Failed to add suggested module:", e);
      return null;
    }
  },

  /**
   * Fallback used when the research found nothing: generate a starter module
   * from the learner's answers without leaving the "building" screen.
   */
  async generateStarterFromProfile(
    userId: string,
    languageName: string,
    opts?: { languageCode?: string | null; courseId?: string | null },
  ): Promise<{ moduleId: string | null; error?: string }> {
    const profile = await loadProfile(userId, opts?.languageCode ?? null);
    if (!profile) return { moduleId: null, error: "profile-not-found" };
    const courseId = opts?.courseId ?? (await ensureStarterCourse(userId, languageName));
    if (!courseId) return { moduleId: null, error: "course-not-created" };
    const res = await generateStarterModule(profile, courseId, languageName);
    return { moduleId: res.moduleId, error: res.error };
  },


  /**
   * Runs right after onboarding: builds the learner profile, looks for
   * existing published modules and only generates content as a last resort.
   */
  async personalizeAfterOnboarding(
    userId: string,
    languageName: string,
    opts?: { languageCode?: string | null; courseId?: string | null },
  ): Promise<PersonalizationResult> {
    const profile = await loadProfile(userId, opts?.languageCode ?? null);
    if (!profile) {
      return {
        courseId: null,
        recommendedCount: 0,
        generated: false,
        awaitingUserMaterial: false,
        error: "profile-not-found",
      };
    }

    const courseId = opts?.courseId ?? (await ensureStarterCourse(userId, languageName));
    if (!courseId) {
      return {
        courseId: null,
        recommendedCount: 0,
        generated: false,
        awaitingUserMaterial: false,
        error: "course-not-created",
      };
    }

    // Library first — even for "I have my own material": if the feed already
    // contains modules matching the language/level/topics, we must offer them
    // instead of generating a duplicate course from scratch.
    let recs = await findRecommendedModules(profile, 5);
    if (recs.length === 0) {
      // Relaxed pass: same language, level nearby, topics optional.
      recs = await findRecommendedModulesRelaxed(profile, 5);
    }

    if (recs.length > 0) {
      let added = 0;
      for (const rec of recs) {
        const id = await attachRecommendedModule(rec, courseId);
        if (id) added += 1;
      }
      if (added > 0) {
        return { courseId, recommendedCount: added, generated: false, awaitingUserMaterial: false };
      }
    }

    // Nothing suitable in the library → respect the user's material choice.
    if (profile.materialMode === "own_material") {
      return { courseId, recommendedCount: 0, generated: false, awaitingUserMaterial: true };
    }

    const generated = await generateStarterModule(profile, courseId, languageName);
    return {
      courseId,
      recommendedCount: 0,
      generated: Boolean(generated.moduleId),
      awaitingUserMaterial: false,
      error: generated.error,
    };
  },



  /**
   * Called after the learner finishes a module — the course keeps growing
   * with the next best matching module instead of being built up-front.
   */
  async suggestNextModule(userId: string, courseId: string): Promise<string | null> {
    const profile = await loadProfile(userId);
    if (!profile || profile.materialMode === "own_material") return null;
    const [next] = await findRecommendedModules(profile, 1);
    if (!next) return null;
    return attachRecommendedModule(next, courseId);
  },
};
