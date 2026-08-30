import { motion } from "framer-motion";
import { type CharDiff } from "@/lib/textUtils";

interface CharDiffDisplayProps {
  diffs: CharDiff[];
  correctAnswer: string;
}

/**
 * Renders a character-level diff with per-char highlighting.
 * - correct chars: normal
 * - wrong chars: red background
 * - extra chars: red + strikethrough
 * - missing chars: yellow dashed underline
 */
export function CharDiffDisplay({ diffs, correctAnswer }: CharDiffDisplayProps) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-0.5">
        {diffs.map((d, i) => {
          let className = "inline-flex items-center justify-center text-xl font-mono font-bold px-1 py-0.5 rounded transition-all min-w-[1ch]";

          switch (d.status) {
            case "correct":
              className += " text-green-600 dark:text-green-400";
              break;
            case "wrong":
              className += " text-red-600 dark:text-red-400 bg-red-500/20 border-b-2 border-red-500";
              break;
            case "extra":
              className += " text-red-500/60 line-through bg-red-500/10";
              break;
            case "missing":
              className += " text-amber-600 dark:text-amber-400 bg-amber-500/15 border-b-2 border-dashed border-amber-500";
              break;
          }

          return (
            <motion.span
              key={i}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className={className}
              title={
                d.status === "wrong" ? "Неправильная буква" :
                d.status === "extra" ? "Лишняя буква" :
                d.status === "missing" ? "Пропущенная буква" : ""
              }
            >
              {d.status === "missing" ? `(${d.char})` : d.char || " "}
            </motion.span>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground text-center">
        Правильный ответ: <span className="font-semibold text-foreground">{correctAnswer}</span>
      </p>
    </div>
  );
}
