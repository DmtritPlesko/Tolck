import { useMemo, useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { streakService } from "@/services/streakService";
import { calculateLevel } from "@/lib/xpSystem";
import { froggyGameService } from "@/services/froggyGameService";
import { FroggyGame } from "@/components/courses/games/froggy/FroggyGame";
import type { FroggyGameSettings, FroggyQuestion } from "@/components/courses/games/froggy/types";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription?: string | null;
}

interface Props {
  courseId: string;
  courseTitle: string;
  /** vocabulary source (used only when `questions` is not provided) */
  words?: Word[];
  /** pre-built questions from the exercise generator / AI layer */
  questions?: FroggyQuestion[];
  settings?: Partial<FroggyGameSettings>;
  lessonId?: string | null;
  moduleId?: string | null;
  gameId?: string | null;
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  onContinue?: () => void;
}

/**
 * Thin integration layer: adapts ТОЛКЪ data into the game contract,
 * saves each attempt as a new session and awards XP.
 * The game engine itself stays language-agnostic.
 */
export function FroggyGameLauncher({
  courseId,
  courseTitle,
  words = [],
  questions,
  settings,
  lessonId,
  moduleId,
  gameId,
  renderTrigger,
  onClose,
  onContinue,
}: Props) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(!renderTrigger);
  const [attempt, setAttempt] = useState(1);

  const gameQuestions = useMemo(
    () => questions && questions.length > 0
      ? questions
      : froggyGameService.buildQuestionsFromWords(words, settings),
    [questions, words, settings]
  );

  const handleClose = () => {
    setIsOpen(false);
    onClose?.();
  };

  const handleFinish = async (
    result: Awaited<ReturnType<typeof froggyGameService.summarize>>
  ) => {
    setAttempt((a) => a + 1);
    if (!user) return;
    try {
      await froggyGameService.saveSession({
        ...result,
        userId: user.id,
        lessonId: lessonId ?? null,
        moduleId: moduleId ?? courseId ?? null,
        gameId: gameId ?? null,
      });
      const xpEarned = Math.min(25, result.correctAnswers * 3);
      const { data: profile } = await supabase
        .from("profiles")
        .select("xp, level")
        .eq("id", user.id)
        .maybeSingle();
      if (profile) {
        const newXp = (profile.xp || 0) + xpEarned;
        await supabase
          .from("profiles")
          .update({ xp: newXp, level: calculateLevel(newXp) })
          .eq("id", user.id);
      }
      await streakService.recordActivity(user.id, {
        exerciseType: "froggy",
        wordsCount: result.correctAnswers,
        xpEarned,
      });
    } catch (e) {
      console.error("[froggy] failed to persist result", e);
    }
  };

  return (
    <>
      {renderTrigger?.(() => setIsOpen(true))}
      <Dialog open={isOpen} onOpenChange={(open) => (open ? setIsOpen(true) : handleClose())}>
        <DialogContent className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-[100dvh] !rounded-none border-0 p-0 overflow-hidden bg-gradient-to-b from-sky-300 via-cyan-300 to-emerald-200">
          <h2 className="sr-only">{courseTitle} — игра «Лягушка»</h2>
          <div className="h-full w-full">
            <FroggyGame
              questions={gameQuestions}
              settings={settings}
              attemptNumber={attempt}
              onFinish={handleFinish}
              onExit={handleClose}
              onContinue={onContinue}
            />
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}
