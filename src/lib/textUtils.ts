/**
 * Utility functions for text normalization and comparison in exercises.
 * Ensures case-insensitive, punctuation-tolerant answer validation.
 */

/**
 * Normalizes text for comparison:
 * - Converts to lowercase
 * - Trims whitespace
 * - Removes common punctuation
 * - Normalizes multiple spaces to single space
 */
export function normalizeText(text: string): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:'"«»„""\-–—()[\]{}]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Compares two strings for equality after normalization
 */
export function textsMatch(userAnswer: string, correctAnswer: string): boolean {
  const normalizedUser = normalizeText(userAnswer);
  const normalizedCorrect = normalizeText(correctAnswer);
  return normalizedUser === normalizedCorrect;
}

/**
 * Compares arrays of words (for Word Order exercises)
 * Uses normalized comparison for each word
 */
export function wordArraysMatch(userWords: string[], correctWords: string[]): boolean {
  if (userWords.length !== correctWords.length) return false;
  
  return userWords.every((word, index) => 
    normalizeText(word) === normalizeText(correctWords[index])
  );
}

/**
 * Checks if two items match (for MatchArrows, pairs, etc.)
 * Case-insensitive and punctuation-tolerant
 */
export function itemsMatch(item1: string, item2: string): boolean {
  return normalizeText(item1) === normalizeText(item2);
}

/**
 * Character-level diff result for highlighting specific errors.
 */
export interface CharDiff {
  char: string;
  status: "correct" | "wrong" | "missing" | "extra";
}

/**
 * Computes a character-level diff between user input and correct answer.
 * Returns per-character status for the user's input + missing chars.
 * Also returns whether the error is "minor" (1 char difference).
 */
export function getCharDiff(userText: string, correctText: string): {
  diffs: CharDiff[];
  isMinorError: boolean;
  errorCount: number;
} {
  const u = userText.toLowerCase();
  const c = correctText.toLowerCase();

  // Simple Levenshtein-like alignment for short strings
  const diffs: CharDiff[] = [];
  let errorCount = 0;

  if (u === c) {
    return {
      diffs: u.split("").map((ch) => ({ char: ch, status: "correct" as const })),
      isMinorError: false,
      errorCount: 0,
    };
  }

  // Use DP to find edit distance and reconstruct alignment
  const n = u.length;
  const m = c.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));

  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (u[i - 1] === c[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to build alignment
  let i = n, j = m;
  const aligned: CharDiff[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && u[i - 1] === c[j - 1]) {
      aligned.push({ char: userText[i - 1], status: "correct" });
      i--; j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      // substitution
      aligned.push({ char: userText[i - 1], status: "wrong" });
      errorCount++;
      i--; j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      // extra char in user input
      aligned.push({ char: userText[i - 1], status: "extra" });
      errorCount++;
      i--;
    } else {
      // missing char
      aligned.push({ char: correctText[j - 1], status: "missing" });
      errorCount++;
      j--;
    }
  }

  aligned.reverse();

  return {
    diffs: aligned,
    isMinorError: errorCount === 1,
    errorCount,
  };
}
