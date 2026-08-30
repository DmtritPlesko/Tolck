import { Rocket, Plane, Soup, Hash, Puzzle, Grid3X3, type LucideIcon } from "lucide-react";
import type { TeacherGameType } from "@/services/teacherGamesService";

export type GameCategoryId = "choice" | "order" | "typing" | "mixed";

export interface GameTemplateSpec {
  type: TeacherGameType;
  label: string;
  icon: LucideIcon;
  hint: string;
  minItems: number;
}

export interface GameCategorySpec {
  id: GameCategoryId;
  label: string;
  description: string;
  /** editor used to fill the content */
  editor: "choice" | "order" | "typing" | "mixed";
  originalLabel: string;
  translationLabel: string;
  helper: string;
  templates: GameTemplateSpec[];
}

export const GAME_CATEGORIES: GameCategorySpec[] = [
  {
    id: "choice",
    label: "Выбор правильного варианта",
    description: "Ученик выбирает верный вариант из нескольких.",
    editor: "choice",
    originalLabel: "Слово/фраза на изучаемом языке",
    translationLabel: "Правильный перевод",
    helper:
      "Каждая строка — один вопрос. Неверные варианты игра берёт из переводов других строк, поэтому добавьте достаточно пар.",
    templates: [
      { type: "blaster", label: "Бластер", icon: Rocket, hint: "Стрельба по астероидам с вариантами.", minItems: 4 },
      { type: "plane", label: "Кот-пилот", icon: Plane, hint: "Самолётик пролетает через верные ответы.", minItems: 4 },
      { type: "froggy", label: "Лягушка ищет берег", icon: Puzzle, hint: "Прыжки по кувшинкам за верные ответы.", minItems: 4 },
    ],
  },
  {
    id: "order",
    label: "Составление правильного порядка",
    description: "Ученик собирает предложение из перемешанных слов.",
    editor: "order",
    originalLabel: "Предложение на изучаемом языке",
    translationLabel: "Перевод на родной язык",
    helper: "Слова разделяйте пробелом — именно они станут «ингредиентами» для сборки.",
    templates: [
      { type: "soup", label: "Суп-переводчик", icon: Soup, hint: "Слова-ингредиенты падают в кастрюлю.", minItems: 3 },
    ],
  },
  {
    id: "typing",
    label: "Ввод ответа вручную",
    description: "Ученик печатает перевод самостоятельно.",
    editor: "typing",
    originalLabel: "Задание (что показываем)",
    translationLabel: "Правильный ответ (что вводит ученик)",
    helper: "Пишите короткие слова или фразы — их придётся вводить руками, без вариантов.",
    templates: [
      { type: "tictactoe", label: "Крестики-нолики", icon: Hash, hint: "9 клеток — 9 заданий на ввод.", minItems: 9 },
    ],
  },
  {
    id: "mixed",
    label: "Смешанный тип",
    description: "Сопоставление и сборка одновременно.",
    editor: "mixed",
    originalLabel: "Слово/фраза",
    translationLabel: "Перевод",
    helper: "Пары «слово — перевод»: игра сама решает, что показать и что скрыть.",
    templates: [
      { type: "puzzle", label: "Пазл", icon: Puzzle, hint: "Сборка картинки за верные пары.", minItems: 4 },
      { type: "match_pairs", label: "Найди пару", icon: Grid3X3, hint: "Открывай карточки и находи пары.", minItems: 4 },
    ],
  },
];

export function findCategoryByType(type: TeacherGameType): GameCategorySpec {
  return (
    GAME_CATEGORIES.find((c) => c.templates.some((t) => t.type === type)) ?? GAME_CATEGORIES[0]
  );
}

export function findTemplate(type: TeacherGameType): GameTemplateSpec | undefined {
  for (const c of GAME_CATEGORIES) {
    const t = c.templates.find((tpl) => tpl.type === type);
    if (t) return t;
  }
  return undefined;
}
