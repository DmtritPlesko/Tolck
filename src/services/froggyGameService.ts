import { supabase } from "@/integrations/supabase/client";
import type {
  FroggyGameSettings,
  FroggyQuestion,
  FroggyQuestionResult,
  FroggySessionResult,
} from "@/components/courses/games/froggy/types";
import { DEFAULT_FROGGY_SETTINGS } from "@/components/courses/games/froggy/types";

export const FROGGY_BASE_SCORE = 100;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface FroggySourceWord {
  id: string;
  word: string;
  translation: string;
  transcription?: string | null;
  image_url?: string | null;
  audio_url?: string | null;
}

/**
 * Adapter: turns vocabulary coming from the Language Profile / lesson layer
 * into the game's question JSON. Distractors are always real words from the
 * same set, never invented by the game.
 */
export function buildQuestionsFromWords(
  words: FroggySourceWord[],
  settings: Partial<FroggyGameSettings> = {}
): FroggyQuestion[] {
  const cfg = { ...DEFAULT_FROGGY_SETTINGS, ...settings };
  const pool = words.filter((w) => w.word?.trim() && w.translation?.trim());
  if (pool.length < 2) return [];

  const optionsCount = Math.min(cfg.answersPerQuestion, pool.length);
  const picked = shuffle(pool).slice(0, Math.min(cfg.questionsCount, pool.length));

  return picked.map((target, index) => {
    const distractors = shuffle(pool.filter((w) => w.id !== target.id)).slice(0, optionsCount - 1);
    const answers = shuffle([
      { id: target.id, text: target.word.trim(), isCorrect: true, translation: target.translation },
      ...distractors.map((d) => ({
        id: d.id,
        text: d.word.trim(),
        isCorrect: false,
        translation: d.translation,
      })),
    ]);
    return {
      id: `q-${index + 1}-${target.id}`,
      question: target.translation.trim(),
      questionImage: target.image_url ?? null,
      questionAudio: target.audio_url ?? null,
      transcription: target.transcription ?? null,
      answers,
      explanation: null,
    } satisfies FroggyQuestion;
  });
}

export function scoreForAnswer(
  settings: FroggyGameSettings,
  responseTimeMs: number,
  attempts: number
): number {
  if (attempts > 1) return Math.round(FROGGY_BASE_SCORE / 2);
  if (settings.scoringMode === "speed") {
    const bonus = Math.max(0, Math.round(50 - responseTimeMs / 200));
    return FROGGY_BASE_SCORE + Math.min(50, bonus);
  }
  return FROGGY_BASE_SCORE;
}

export function summarize(params: {
  questions: FroggyQuestion[];
  results: FroggyQuestionResult[];
  score: number;
  startedAt: Date;
  finishedAt: Date;
}): Omit<FroggySessionResult, "userId" | "lessonId" | "moduleId" | "gameId"> {
  const { questions, results, score, startedAt, finishedAt } = params;
  const correct = results.filter((r) => r.isCorrect && r.attempts === 1).length;
  const incorrect = results.reduce((sum, r) => sum + Math.max(0, r.attempts - 1), 0);
  const total = questions.length;
  return {
    totalQuestions: total,
    correctAnswers: correct,
    incorrectAnswers: incorrect,
    accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
    score,
    duration: Math.max(0, Math.round((finishedAt.getTime() - startedAt.getTime()) / 1000)),
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    questions: results,
  };
}

export const froggyGameService = {
  buildQuestionsFromWords,
  scoreForAnswer,
  summarize,

  /** Every play creates a NEW attempt — previous sessions are never overwritten. */
  async saveSession(session: FroggySessionResult): Promise<string | null> {
    if (!session.userId) return null;
    const { data, error } = await supabase
      .from("froggy_game_sessions")
      .insert({
        user_id: session.userId,
        lesson_id: session.lessonId ?? null,
        module_id: session.moduleId ?? null,
        game_id: session.gameId ?? null,
        total_questions: session.totalQuestions,
        correct_answers: session.correctAnswers,
        incorrect_answers: session.incorrectAnswers,
        accuracy: session.accuracy,
        score: session.score,
        duration_seconds: session.duration,
        questions: session.questions as unknown as never,
        started_at: session.startedAt,
        completed_at: session.finishedAt,
      })
      .select("id")
      .maybeSingle();
    if (error) {
      console.error("[froggy] failed to save session", error);
      return null;
    }
    return data?.id ?? null;
  },

  async listAttempts(userId: string, gameId?: string | null) {
    let query = supabase
      .from("froggy_game_sessions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (gameId) query = query.eq("game_id", gameId);
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },
};
