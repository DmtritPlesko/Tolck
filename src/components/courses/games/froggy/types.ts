// Universal, language-agnostic contract for the Froggy game.
// The game engine NEVER generates linguistic content — it only renders
// what the exercise/AI layer produced.

export interface FroggyAnswer {
  id: string;
  text: string;
  isCorrect: boolean;
  /** optional translation shown as a hint after answering */
  translation?: string | null;
}

export interface FroggyQuestion {
  id: string;
  question: string;
  questionImage?: string | null;
  questionAudio?: string | null;
  answers: FroggyAnswer[];
  explanation?: string | null;
  transcription?: string | null;
  translation?: string | null;
  grammarCategory?: string | null;
  difficulty?: "easy" | "medium" | "hard" | null;
  topic?: string | null;
}

export interface FroggyGameSettings {
  questionsCount: number;
  answersPerQuestion: 2 | 3 | 4;
  allowRetry: boolean;
  showExplanation: boolean;
  enableTimer: boolean;
  enableSound: boolean;
  scoringMode: "simple" | "speed";
  difficulty: "easy" | "medium" | "hard";
  /** how many wrong jumps the player can afford */
  lives: number;
  /** seconds allowed per turn; 0 disables the turn timer */
  turnSeconds: number;
}

export const DEFAULT_FROGGY_SETTINGS: FroggyGameSettings = {
  questionsCount: 7,
  answersPerQuestion: 3,
  allowRetry: true,
  showExplanation: true,
  enableTimer: true,
  enableSound: true,
  scoringMode: "simple",
  difficulty: "easy",
  lives: 5,
  turnSeconds: 20,
};

export type PlatformState = "locked" | "current" | "completed" | "failed";

export interface FroggyQuestionResult {
  questionId: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  attempts: number;
  responseTime: number;
}

export interface FroggySessionResult {
  userId?: string | null;
  lessonId?: string | null;
  moduleId?: string | null;
  gameId?: string | null;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracy: number;
  score: number;
  duration: number;
  startedAt: string;
  finishedAt: string;
  questions: FroggyQuestionResult[];
}
