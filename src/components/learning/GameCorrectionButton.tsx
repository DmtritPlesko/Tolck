import { CorrectSentenceButton } from "@/components/learning/CorrectSentenceButton";

export interface GameCorrection {
  /** Text (words/sentences) shown by the game that can be corrected */
  originalText: string;
  exerciseType?: string | null;
  targetLanguage?: string | null;
  languageProfileId?: string | null;
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
}

/**
 * Floating "!" correction button for game players.
 * Positioned exactly like in Soup game: top-right, left of the close (X) button.
 */
export function GameCorrectionButton({ correction }: { correction?: GameCorrection | null }) {
  if (!correction?.originalText?.trim()) return null;
  return (
    <div className="absolute top-3 right-[68px] z-[60]">
      <CorrectSentenceButton
        originalText={correction.originalText}
        exerciseType={correction.exerciseType ?? "game"}
        targetLanguage={correction.targetLanguage ?? null}
        languageProfileId={correction.languageProfileId ?? null}
        courseId={correction.courseId ?? null}
        moduleId={correction.moduleId ?? null}
        lessonId={correction.lessonId ?? null}
        variant="hint"
        className="h-11 w-11 rounded-full bg-black/70 backdrop-blur-sm text-amber-300 hover:bg-black/90 hover:text-amber-200 shadow-lg ring-2 ring-white/40 [&>svg]:h-5 [&>svg]:w-5"
      />
    </div>
  );
}
