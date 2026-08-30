// Work formats a module is suitable for. Codes mirror the teacher onboarding
// step "Формат работы" (`profiles.teaching_format`) so published modules can be
// matched against that answer. The field is OPTIONAL on a module: an empty value
// means "подходит для любого формата".

export interface WorkFormat {
  code: string;
  label: string;
  shortLabel: string;
  emoji: string;
}

export const WORK_FORMATS: WorkFormat[] = [
  { code: "solo", label: "Индивидуально", shortLabel: "Индивидуально", emoji: "🧑‍🏫" },
  { code: "small_group", label: "Малые группы", shortLabel: "Малые группы", emoji: "👥" },
  { code: "school_class", label: "Классы в школе", shortLabel: "Класс", emoji: "🏫" },
  { code: "online_tutor", label: "Онлайн-занятия", shortLabel: "Онлайн", emoji: "💻" },
  { code: "parents_kids", label: "Родители со своими детьми", shortLabel: "Родитель + ребёнок", emoji: "👨‍👩‍👧" },
  { code: "heritage", label: "Наследственный / родной язык", shortLabel: "Родной язык", emoji: "🌍" },
];

export function getWorkFormat(code: string | null | undefined): WorkFormat | undefined {
  if (!code) return undefined;
  return WORK_FORMATS.find(f => f.code === code);
}

export function getWorkFormatLabel(code: string | null | undefined): string | null {
  return getWorkFormat(code)?.shortLabel ?? null;
}
