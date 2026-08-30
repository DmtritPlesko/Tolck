import { useCallback } from "react";
import { soundManager } from "@/lib/soundManager";

/**
 * Hook for exercise sound effects.
 * Delegates to the centralized SoundManager for consistent,
 * cohesive micro-interaction sounds across the platform.
 */
export const useExerciseSounds = () => {
  const onCorrectAnswer = useCallback(() => {
    soundManager.play('correct');
  }, []);

  const onWrongAnswer = useCallback(() => {
    soundManager.play('wrong');
  }, []);

  const onExerciseComplete = useCallback(() => {
    soundManager.play('complete');
  }, []);

  const onInteraction = useCallback(() => {
    soundManager.play('click');
  }, []);

  const onNext = useCallback(() => {
    soundManager.play('next');
  }, []);

  const onDragStart = useCallback(() => {
    soundManager.play('dragStart');
  }, []);

  const onDropSuccess = useCallback(() => {
    soundManager.play('dropSuccess');
  }, []);

  const onDropFail = useCallback(() => {
    soundManager.play('dropFail');
  }, []);

  return {
    onCorrectAnswer,
    onWrongAnswer,
    onExerciseComplete,
    onInteraction,
    onNext,
    onDragStart,
    onDropSuccess,
    onDropFail,
  };
};
