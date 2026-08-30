/**
 * Centralized XP & Level System
 * Progressive difficulty curve inspired by Duolingo
 */

// XP required to go FROM level N to level N+1
const XP_PER_LEVEL: number[] = [
  0,    // level 1 (start)
  60,   // level 2
  80,   // level 3
  100,  // level 4
  130,  // level 5
  160,  // level 6
  200,  // level 7
  250,  // level 8
  300,  // level 9
  400,  // level 10
  500,  // level 11
  600,  // level 12
  750,  // level 13
  900,  // level 14
  1100, // level 15
  1300, // level 16
  1500, // level 17
  1800, // level 18
  2100, // level 19
  2500, // level 20
];

const MAX_DEFINED_LEVEL = XP_PER_LEVEL.length;

/** XP needed to advance from `level` to `level + 1` */
export function xpForNextLevel(level: number): number {
  if (level < 1) return XP_PER_LEVEL[1];
  if (level >= MAX_DEFINED_LEVEL) {
    // Beyond defined levels: keep growing at ~20% per level
    return Math.floor(2500 * Math.pow(1.2, level - MAX_DEFINED_LEVEL));
  }
  return XP_PER_LEVEL[level];
}

/** Total XP needed to reach `level` from 0 */
export function totalXpForLevel(level: number): number {
  let total = 0;
  for (let i = 1; i < level; i++) {
    total += xpForNextLevel(i);
  }
  return total;
}

/** Calculate current level from total XP */
export function calculateLevel(totalXp: number): number {
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpForNextLevel(level)) {
    remaining -= xpForNextLevel(level);
    level++;
  }
  return level;
}

/** XP progress within current level (for progress bar) */
export function xpProgressInLevel(totalXp: number): { current: number; needed: number } {
  const level = calculateLevel(totalXp);
  const xpAtLevelStart = totalXpForLevel(level);
  return {
    current: totalXp - xpAtLevelStart,
    needed: xpForNextLevel(level),
  };
}

// ─── Reward Constants ────────────────────────────────────────

type RewardType =
  | "lesson"
  | "lesson_lab"
  | "quiz"
  | "blaster"
  | "plane"
  | "tictactoe"
  | "match_pairs"
  | "puzzle"
  | "srs_review";

interface LessonParams { correct: number; streak: number }
interface LessonLabParams { correct: number }
interface QuizParams { correct: number }
interface BlasterParams { score: number; level: number }
interface PlaneParams { score: number; level: number }
interface TicTacToeParams { result: "win" | "lose" | "draw"; score: number }
interface MatchPairsParams { matchedPairs: number }
interface PuzzleParams { correct: number }
interface ReviewParams { correct: boolean }

type RewardParams = {
  lesson: LessonParams;
  lesson_lab: LessonLabParams;
  quiz: QuizParams;
  blaster: BlasterParams;
  plane: PlaneParams;
  tictactoe: TicTacToeParams;
  match_pairs: MatchPairsParams;
  puzzle: PuzzleParams;
  srs_review: ReviewParams;
};

/**
 * Calculate XP reward for an activity.
 * All XP values are intentionally low to slow progression.
 */
export function xpReward<T extends RewardType>(type: T, params: RewardParams[T]): number {
  switch (type) {
    case "lesson": {
      const p = params as LessonParams;
      // 3 XP per correct answer + 2 XP bonus every 5 streak
      return p.correct * 3 + Math.floor(p.streak / 5) * 2;
    }
    case "lesson_lab": {
      const p = params as LessonLabParams;
      // 3 XP per correct, capped at 25
      return Math.min(25, Math.max(3, p.correct * 3));
    }
    case "quiz": {
      const p = params as QuizParams;
      // 3 XP per correct answer
      return p.correct * 3;
    }
    case "blaster": {
      const p = params as BlasterParams;
      // 2 XP per correct (score) + 3 per level, capped at 25
      return Math.min(25, p.score * 2 + p.level * 3);
    }
    case "plane": {
      const p = params as PlaneParams;
      // Same as blaster
      return Math.min(25, p.score * 2 + p.level * 3);
    }
    case "tictactoe": {
      const p = params as TicTacToeParams;
      if (p.result === "win") return 20;
      if (p.result === "draw") return 8;
      return 3; // lose
    }
    case "match_pairs": {
      const p = params as MatchPairsParams;
      // 2 XP per matched pair, capped at 15
      return Math.min(15, p.matchedPairs * 2);
    }
    case "puzzle": {
      const p = params as PuzzleParams;
      // 2 XP per correct, capped at 20
      return Math.min(20, p.correct * 2);
    }
    case "srs_review": {
      const p = params as ReviewParams;
      return p.correct ? 2 : 0;
    }
    default:
      return 0;
  }
}
