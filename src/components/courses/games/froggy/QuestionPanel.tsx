import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FroggyQuestion } from "./types";

interface Props {
  question: FroggyQuestion;
  index: number;
  total: number;
  /** shown after a wrong attempt */
  hint?: string | null;
  onPlayAudio?: (url: string) => void;
}

/**
 * Compact question card above the pond. It never covers the scene —
 * the lily pads themselves are the answer controls.
 */
export function QuestionPanel({ question, index, total, hint, onPlayAudio }: Props) {
  return (
    <div className="rounded-2xl border-2 border-white/80 bg-white/90 shadow-lg backdrop-blur px-4 py-3 text-center">
      <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">
        Вопрос {Math.min(index + 1, total)} / {total}
      </div>

      {question.questionImage && (
        <img
          src={question.questionImage}
          alt={question.question}
          loading="lazy"
          className="mx-auto mt-2 max-h-28 rounded-xl object-contain"
        />
      )}

      <div className="mt-1 flex items-center justify-center gap-2">
        <h3 className="text-xl sm:text-3xl font-black leading-tight text-emerald-950">
          {question.question}
        </h3>
        {question.questionAudio && onPlayAudio && (
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full min-h-11 min-w-11"
            onClick={() => onPlayAudio(question.questionAudio!)}
            aria-label="Прослушать"
          >
            <Volume2 className="w-5 h-5" />
          </Button>
        )}
      </div>

      {question.transcription && (
        <p className="text-sm text-muted-foreground">[{question.transcription}]</p>
      )}

      <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
        {hint || "Выбери кочку, на которую прыгнет лягушка"}
      </p>
    </div>
  );
}
