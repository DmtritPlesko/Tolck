import { CorrectSentenceButton } from "@/components/learning/CorrectSentenceButton";

interface ExerciseCorrectionBarProps {
  /** AI-generated content of this exercise / game, one item per line */
  originalText: string;
  exerciseType?: string | null;
  languageProfileId?: string | null;
  targetLanguage?: string | null;
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
}

/**
 * Compact "found a mistake?" strip shown under every exercise and game in the
 * lesson player. It is always visible — even when the course has no language
 * profile yet — because the backend now resolves (or creates) the profile from
 * the module/lesson context.
 */
export function ExerciseCorrectionBar({
  originalText,
  exerciseType,
  languageProfileId,
  targetLanguage,
  courseId,
  moduleId,
  lessonId,
}: ExerciseCorrectionBarProps) {
  if (!originalText.trim()) return null;

  return (
    <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
      <span>Нашли ошибку в задании?</span>
      <CorrectSentenceButton
        originalText={originalText}
        languageProfileId={languageProfileId}
        targetLanguage={targetLanguage}
        courseId={courseId}
        moduleId={moduleId}
        lessonId={lessonId}
        exerciseType={exerciseType}
        variant="button"
        className="h-7 px-2 text-xs"
      />
    </div>
  );
}
