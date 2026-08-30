import { supabase } from "@/integrations/supabase/client";
import { progressService, WordMastery } from "@/services/progressService";

export interface ReviewWord {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  mastery: WordMastery | null;
}

export const REVIEW_SESSION_SIZE = 20;

/**
 * Priority score for a review candidate. Higher = shown earlier.
 * Words the user keeps swiping as "Пока изучаю" (left swipe → incorrect_count
 * grows, streak resets, mastery stays low) get the strongest boost.
 */
function priorityScore(
  w: ReviewWord,
  opts: { due: boolean; inDict: boolean; now: number },
): number {
  const m = w.mastery;
  const level = m?.mastery_level ?? 0;
  const incorrect = m?.incorrect_count ?? 0;
  const correct = m?.correct_count ?? 0;
  const streak = m?.streak ?? 0;

  let score = 0;

  // 1. Struggling words first: many "still learning" swipes, low mastery
  score += incorrect * 12;
  score += Math.max(0, 4 - level) * 10;
  if (streak === 0 && (incorrect > 0 || correct > 0)) score += 15;

  // 2. Error rate
  const attempts = incorrect + correct;
  if (attempts > 0) score += (incorrect / attempts) * 25;

  // 3. SRS: due words, the more overdue the better
  if (opts.due) {
    score += 20;
    if (m?.next_review_at) {
      const overdueHours =
        (opts.now - new Date(m.next_review_at).getTime()) / 3_600_000;
      score += Math.min(30, Math.max(0, overdueHours));
    }
  }

  // 4. Brand-new dictionary words still deserve a slot
  if (opts.inDict && !m) score += 18;

  // Correct answers slowly retire a word
  score -= correct * 4;

  return score;
}

/**
 * Load up to `limit` unique words for a review session.
 * Shared by /review page and the "Повторить слова" game launcher so
 * both surfaces work on exactly the same pool of words.
 */
export async function loadReviewWords(
  userId: string,
  limit = REVIEW_SESSION_SIZE,
): Promise<ReviewWord[]> {
  // Pull a wider due pool than the session size so prioritisation is meaningful
  const dueIds = await progressService.getDueWords(userId, undefined, limit * 5);

  const { data: dictRows } = await supabase
    .from("user_dictionary")
    .select("word_id")
    .eq("user_id", userId);
  const dictIds = (dictRows || []).map((r) => r.word_id);
  const dictSet = new Set(dictIds);
  const dueSet = new Set(dueIds);

  const wordIds = Array.from(new Set([...dueIds, ...dictIds]));
  if (wordIds.length === 0) return [];

  const { data: words } = await supabase
    .from("words")
    .select("id, word, translation, transcription")
    .in("id", wordIds);

  const masteryData = await progressService.getWordMastery(userId);
  const masteryMap = new Map(masteryData.map((m) => [m.word_id, m]));

  // Deduplicate by word id AND by normalized text so the same lexeme coming
  // from different modules/lessons never shows up twice in one session.
  const seenIds = new Set<string>();
  const seenText = new Set<string>();
  const candidates: ReviewWord[] = [];

  for (const w of words || []) {
    if (!w?.id || seenIds.has(w.id)) continue;
    const key = `${(w.word || "").trim().toLowerCase()}|${(w.translation || "")
      .trim()
      .toLowerCase()}`;
    if (seenText.has(key)) continue;

    const mastery = masteryMap.get(w.id) || null;
    const isDue = dueSet.has(w.id);
    const inDict = dictSet.has(w.id);

    // Well-known dictionary words that SRS hasn't scheduled yet stay hidden
    if (!isDue) {
      if (!inDict) continue;
      if ((mastery?.mastery_level ?? 0) >= 3) continue;
    }

    seenIds.add(w.id);
    seenText.add(key);
    candidates.push({ ...w, mastery });
  }

  const now = Date.now();
  candidates.sort(
    (a, b) =>
      priorityScore(b, { due: dueSet.has(b.id), inDict: dictSet.has(b.id), now }) -
      priorityScore(a, { due: dueSet.has(a.id), inDict: dictSet.has(a.id), now }),
  );

  return candidates.slice(0, limit);
}
