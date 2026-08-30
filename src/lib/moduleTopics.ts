// Shared catalog of interest topics used to tag modules AND to match them
// with learner interests picked during onboarding.
//
// The `code` values here are the CANONICAL topic ids stored on `modules.topics`.
// Onboarding stores its own goal codes on `profiles.learning_goals` — some of
// those codes are role-specific (e.g. `grandparents`, `family_travel`,
// `media_kids`). `mapOnboardingGoalToTopic` normalises them to canonical ids
// so we can match a learner's interests against a module's topics later.

export interface ModuleTopic {
  code: string;
  label: string;
  emoji: string;
}

export const MODULE_TOPICS: ModuleTopic[] = [
  { code: "daily", label: "Быт и общение", emoji: "💬" },
  { code: "family", label: "Семья и родные", emoji: "❤️" },
  { code: "travel", label: "Путешествия", emoji: "✈️" },
  { code: "work", label: "Работа", emoji: "💼" },
  { code: "study", label: "Учёба", emoji: "🎓" },
  { code: "school", label: "Школа", emoji: "🏫" },
  { code: "media", label: "Кино, книги, музыка", emoji: "🎬" },
  { code: "development", label: "Общее развитие", emoji: "🧠" },
  { code: "heritage", label: "Родной язык и культура", emoji: "🌍" },
  { code: "curiosity", label: "Просто интересно", emoji: "✨" },
];

const ONBOARDING_TO_TOPIC: Record<string, string> = {
  // student goals
  work: "work",
  study: "study",
  travel: "travel",
  daily: "daily",
  family: "family",
  media: "media",
  curiosity: "curiosity",
  // parent goals
  school: "school",
  grandparents: "family",
  family_travel: "travel",
  media_kids: "media",
  development: "development",
  heritage: "heritage",
};

export function mapOnboardingGoalToTopic(goalCode: string): string | null {
  return ONBOARDING_TO_TOPIC[goalCode] ?? null;
}

export function mapOnboardingGoalsToTopics(goalCodes: string[] | null | undefined): string[] {
  if (!goalCodes?.length) return [];
  const out = new Set<string>();
  for (const c of goalCodes) {
    const t = mapOnboardingGoalToTopic(c);
    if (t) out.add(t);
  }
  return Array.from(out);
}

export function getTopicByCode(code: string): ModuleTopic | undefined {
  return MODULE_TOPICS.find(t => t.code === code);
}
