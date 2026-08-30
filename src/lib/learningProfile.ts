// Internal learner profile used ONLY by the recommendation engine.
// It is never displayed to the user — it exists to translate onboarding
// answers into concrete search criteria for the module library (Feed).

import { mapOnboardingGoalsToTopics } from "@/lib/moduleTopics";

export type OnboardingLevel = "zero" | "few_words" | "basic" | "confident";

export interface UserLearningProfile {
  userId: string;
  language: string | null;
  role: "student" | "parent" | "teacher";
  level: OnboardingLevel | null;
  cefr: string;
  goals: string[];
  topics: string[];
  ageGroup: string | null;
  /** Work formats the learner/teacher needs (matches `modules.work_format`). */
  workFormats: string[];
  materialMode: string | null;
  /** How many words a generated starter module should contain. */
  starterWordCount: number;
}

const LEVEL_TO_CEFR: Record<string, string> = {
  zero: "A0",
  few_words: "A1",
  basic: "A2",
  confident: "B1",
};

const LEVEL_TO_WORDS: Record<string, number> = {
  zero: 15,
  few_words: 18,
  basic: 20,
  confident: 28,
};

// Teacher audience codes (onboarding) now share the module age-group codes 1:1.
// Legacy values are normalized so old profiles keep matching.
const AUDIENCE_TO_AGE: Record<string, string> = {
  preschool: "preschool",
  primary: "primary",
  teens: "teens",
  teenagers: "teens",
  adults: "adults",
  adult: "adults",
  "4-6": "preschool",
  "7-10": "primary",
  "11-14": "teens",
  "15-18": "teens",
  // "parents_kids" is a work format, not an age group — intentionally unmapped.
};

export function levelToCefr(level: string | null | undefined): string {
  if (!level) return "A1";
  return LEVEL_TO_CEFR[level] ?? "A1";
}

export function levelToStarterWordCount(level: string | null | undefined): number {
  if (!level) return 15;
  return LEVEL_TO_WORDS[level] ?? 15;
}

export function audienceToAgeGroup(audience: string[] | null | undefined): string | null {
  if (!audience?.length) return null;
  for (const code of audience) {
    const mapped = AUDIENCE_TO_AGE[code];
    if (mapped) return mapped;
  }
  return null;
}

interface ProfileRow {
  id: string;
  proficiency_level?: string | null;
  learning_goals?: string[] | null;
  teaching_audience?: string[] | null;
  teaching_format?: string[] | null;
  learning_material_mode?: string | null;
}

export function buildLearningProfile(params: {
  profile: ProfileRow;
  role: "student" | "parent" | "teacher";
  language: string | null;
}): UserLearningProfile {
  const { profile, role, language } = params;
  const level = (profile.proficiency_level ?? null) as OnboardingLevel | null;
  const goals = profile.learning_goals ?? [];
  const audience = profile.teaching_audience ?? [];
  const formats = new Set(profile.teaching_format ?? []);

  // "Родители со своими детьми" lives in the audience step but is a work format.
  if (audience.includes("parents_kids")) formats.add("parents_kids");

  return {
    userId: profile.id,
    language,
    role,
    level,
    cefr: levelToCefr(level),
    goals,
    topics: mapOnboardingGoalsToTopics(goals),
    ageGroup:
      role === "teacher"
        ? audienceToAgeGroup(audience)
        : role === "student"
          ? "adults"
          : null,
    workFormats: Array.from(formats),
    materialMode: profile.learning_material_mode ?? null,
    starterWordCount: levelToStarterWordCount(level),
  };
}
