// Shared catalog of learner age groups. Codes are intentionally identical to
// the teacher-audience codes used in onboarding (`profiles.teaching_audience`),
// so a module's `age_group` can be matched against onboarding answers directly.

export interface AgeGroup {
  code: string;
  label: string;
  shortLabel: string;
  emoji: string;
}

export const AGE_GROUPS: AgeGroup[] = [
  { code: "preschool", label: "Дошкольники (3–6) — игровой формат", shortLabel: "Дошкольники", emoji: "🧸" },
  { code: "primary", label: "Младшие школьники (7–10)", shortLabel: "7–10 лет", emoji: "🎒" },
  { code: "teens", label: "Подростки (11–17)", shortLabel: "Подростки", emoji: "🎧" },
  { code: "adults", label: "Взрослые", shortLabel: "Взрослые", emoji: "🧑" },
];

// Legacy age codes stored before the onboarding alignment.
const LEGACY_AGE_CODES: Record<string, string> = {
  "4-6": "preschool",
  "7-10": "primary",
  "11-14": "teens",
  "15-18": "teens",
  adult: "adults",
};

export function normalizeAgeGroupCode(code: string | null | undefined): string | null {
  if (!code) return null;
  return LEGACY_AGE_CODES[code] ?? code;
}

export function getAgeGroup(code: string | null | undefined): AgeGroup | undefined {
  const normalized = normalizeAgeGroupCode(code);
  if (!normalized) return undefined;
  return AGE_GROUPS.find(a => a.code === normalized);
}

export function getAgeGroupLabel(code: string | null | undefined): string | null {
  return getAgeGroup(code)?.shortLabel ?? null;
}
