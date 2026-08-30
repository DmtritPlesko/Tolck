// Extracts a short, human-readable representation of the AI-generated content
// of an exercise / game so the learner can correct it and teach the system.
// Each exercise type stores its content in a different shape, so we normalize
// here instead of duplicating the logic in every component.

type Settings = Record<string, unknown> | null | undefined;

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function joinLines(lines: string[], max = 12): string {
  return lines.filter(Boolean).slice(0, max).join("\n");
}

/**
 * Returns the correctable text for an exercise block, or "" when the exercise
 * has no generated sentences worth correcting (pure word lists, etc.).
 */
export function extractCorrectableText(type: string | null | undefined, settings: Settings): string {
  const s = (settings ?? {}) as Record<string, unknown>;

  switch (type) {
    case "fill_blanks":
      return joinLines(
        asArray(s.sentences).map((item) => {
          const o = item as Record<string, unknown>;
          const sentence = str(o.sentence) || str(o.text);
          const answer = str(o.answer);
          return answer ? `${sentence}  [${answer}]` : sentence;
        }),
      );

    case "translation":
      return joinLines(
        asArray(s.sentences).map((item) => {
          const o = item as Record<string, unknown>;
          const source = str(o.source);
          const target = str(o.target);
          return source && target ? `${source} → ${target}` : source || target;
        }),
      );

    case "word_order":
      return joinLines(
        asArray(s.sentences).map((item) => {
          const o = item as Record<string, unknown>;
          return str(o.original) || asArray(o.words).map(str).join(" ");
        }),
      );

    case "quiz":
      return joinLines(
        asArray(s.questions).map((item) => {
          const o = item as Record<string, unknown>;
          const q = str(o.question);
          const a = str(o.correct_answer) || str(o.answer);
          return a ? `${q}  → ${a}` : q;
        }),
      );

    case "dialogue_choice":
      return joinLines(
        asArray(s.questions).map((item) => {
          const o = item as Record<string, unknown>;
          const q = str(o.question) || str(o.prompt);
          const a = str(o.correct_answer) || str(o.answer);
          return a ? `${q}  → ${a}` : q;
        }),
      );

    case "sorting":
      return joinLines(
        asArray(s.items).map((item) => {
          const o = item as Record<string, unknown>;
          const w = str(o.word) || str(o.text);
          const c = str(o.category);
          return c ? `${w} — ${c}` : w;
        }),
      );

    case "match_arrows":
      return joinLines(
        asArray(s.pairs).map((item) => {
          const o = item as Record<string, unknown>;
          return `${str(o.left)} — ${str(o.right)}`;
        }),
      );

    case "missing_letters":
    case "flashcards":
      return joinLines(
        asArray(s.words).map((item) => {
          const o = item as Record<string, unknown>;
          const w = str(o.word);
          const t = str(o.translation);
          return t ? `${w} — ${t}` : w;
        }),
      );

    default: {
      // Generic fallback: any array of objects carrying a sentence-like field.
      for (const key of ["sentences", "questions", "items", "pairs", "words"]) {
        const arr = asArray(s[key]);
        if (arr.length) {
          return joinLines(
            arr.map((item) => {
              if (typeof item === "string") return item;
              const o = item as Record<string, unknown>;
              return (
                str(o.sentence) || str(o.original) || str(o.question) ||
                str(o.text) || str(o.word) || ""
              );
            }),
          );
        }
      }
      return "";
    }
  }
}

/** Correctable text for a game block (soup translator, etc.). */
export function extractGameCorrectableText(
  gameType: string | null | undefined,
  soupSentences: { original: string; words: string[] }[],
  words: { word: string; translation: string }[],
): string {
  if (gameType === "soup" && soupSentences.length) {
    return joinLines(soupSentences.map((s) => `${s.original} → ${s.words.join(" ")}`));
  }
  return joinLines(words.map((w) => `${w.word} — ${w.translation}`));
}
