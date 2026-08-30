import { normalizeText } from "@/lib/textUtils";

const PLACEHOLDER_CATEGORY_REGEX = /^(?:группа|group|category|категория)\s*(\d+)$/i;

export function normalizeCategoryName(value?: string | null): string {
  return normalizeText(value ?? "");
}

export function resolveSortingCategory(
  value: string | undefined | null,
  categories: string[],
): string {
  const rawValue = value?.trim() ?? "";

  if (!rawValue) {
    return "";
  }

  const directMatch = categories.find(
    (category) => normalizeCategoryName(category) === normalizeCategoryName(rawValue),
  );

  if (directMatch) {
    return directMatch;
  }

  const placeholderMatch = rawValue.match(PLACEHOLDER_CATEGORY_REGEX);

  if (placeholderMatch) {
    const placeholderIndex = Number(placeholderMatch[1]) - 1;

    if (placeholderIndex >= 0 && placeholderIndex < categories.length) {
      return categories[placeholderIndex];
    }
  }

  return rawValue;
}

export function sortingCategoriesMatch(
  assignedCategory: string | undefined | null,
  expectedCategory: string | undefined | null,
  categories: string[],
): boolean {
  return (
    normalizeCategoryName(assignedCategory) ===
    normalizeCategoryName(resolveSortingCategory(expectedCategory, categories))
  );
}

export function syncSortingItemsWithCategoryRename<
  T extends { category?: string | null },
>(items: T[], previousCategory: string, nextCategory: string): T[] {
  const previousNormalized = normalizeCategoryName(previousCategory);

  if (!previousNormalized) {
    return items;
  }

  return items.map((item) =>
    normalizeCategoryName(item.category) === previousNormalized
      ? { ...item, category: nextCategory }
      : item,
  );
}
