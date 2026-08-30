import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, ArrowLeftRight, Languages, Trophy, Sparkles, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { textsMatch, getCharDiff } from "@/lib/textUtils";
import { CharDiffDisplay } from "./CharDiffDisplay";
import { CorrectSentenceButton } from "@/components/learning/CorrectSentenceButton";

interface TranslationExerciseProps {
  settings: {
    sentences?: Array<{
      source: string;
      target: string;
      direction?: "forward" | "backward";
    }>;
    pairs?: Array<{
      source: string;
      target: string;
    }>;
    sourceLang?: string;
    targetLang?: string;
    sourceLanguage?: string;
    targetLanguage?: string;
  };
  onComplete?: (score: number, total: number) => void;
  /** Used to enable the "Исправить" button so corrections train the AI. */
  languageProfileId?: string | null;
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
}

export function TranslationExercise({ settings, onComplete, languageProfileId, courseId, moduleId, lessonId }: TranslationExerciseProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [showRetry, setShowRetry] = useState(false);
  const [diffResult, setDiffResult] = useState<ReturnType<typeof getCharDiff> | null>(null);
  const [isSwapped, setIsSwapped] = useState(false);
  
  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();

  const rawSentences = settings?.sentences || settings?.pairs || [];
  const sentences = useMemo(() => rawSentences.map((item: any) => ({
    source: isSwapped ? item.target || "" : item.source || "",
    target: isSwapped ? item.source || "" : item.target || "",
    direction: item.direction,
  })), [rawSentences, isSwapped]);
  
  const currentSentence = sentences[currentIndex];
  const sourceLang = settings?.sourceLang || settings?.sourceLanguage || "Исходный";
  const targetLang = settings?.targetLang || settings?.targetLanguage || "Перевод";
  const progress = sentences.length > 0 ? ((currentIndex + (showResult ? 1 : 0)) / sentences.length) * 100 : 0;

  const checkAnswer = () => {
    const correct = textsMatch(userAnswer, currentSentence.target);
    
    if (correct) {
      setIsCorrect(true);
      setShowResult(true);
      setDiffResult(null);
      setScore(score + 1);
      onCorrectAnswer();
      return;
    }

    // Wrong answer — compute diff
    const diff = getCharDiff(userAnswer.trim(), currentSentence.target.trim());
    setDiffResult(diff);

    // If minor error (1 char) and first attempt — offer retry
    if (diff.isMinorError && attempt === 1) {
      setShowRetry(true);
      onWrongAnswer();
      return;
    }

    // Final wrong
    setIsCorrect(false);
    setShowResult(true);
    onWrongAnswer();
  };

  const handleRetry = () => {
    setAttempt(2);
    setShowRetry(false);
    setDiffResult(null);
    setUserAnswer("");
  };

  const nextSentence = () => {
    if (currentIndex < sentences.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setUserAnswer("");
      setShowResult(false);
      setShowRetry(false);
      setDiffResult(null);
      setAttempt(1);
    } else {
      setCompleted(true);
      onExerciseComplete();
      onComplete?.(score + (isCorrect ? 0 : 0), sentences.length);
    }
  };

  // Auto-advance on correct, auto-reset on wrong to allow retry
  useEffect(() => {
    if (!showResult) return;
    if (isCorrect) {
      const t = setTimeout(() => nextSentence(), 1000);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setShowResult(false);
      setIsCorrect(false);
      setDiffResult(null);
      setUserAnswer("");
    }, 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResult, isCorrect]);

  // Reset current answer state when translation direction is swapped
  useEffect(() => {
    setUserAnswer("");
    setShowResult(false);
    setShowRetry(false);
    setDiffResult(null);
    setAttempt(1);
    setIsCorrect(false);
  }, [isSwapped]);

  const restart = () => {
    setCurrentIndex(0);
    setUserAnswer("");
    setShowResult(false);
    setIsCorrect(false);
    setScore(0);
    setCompleted(false);
    setShowRetry(false);
    setDiffResult(null);
    setAttempt(1);
    setIsSwapped(false);
  };

  if (sentences.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Languages className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет предложений для перевода</p>
      </div>
    );
  }

  if (completed) {
    const percentage = Math.round((score / sentences.length) * 100);
    const emoji = percentage >= 80 ? "🌍" : percentage >= 50 ? "📚" : "💪";
    
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <div className="relative inline-block mb-6">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/30">
            <Languages className="w-12 h-12 text-white" />
          </div>
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3, type: "spring" }}
            className="absolute -top-2 -right-2 text-4xl"
          >
            {emoji}
          </motion.span>
        </div>
        
        <h3 className="text-2xl font-bold mb-2 text-blue-600 dark:text-blue-400">
          Перевод завершён!
        </h3>
        
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-blue-50 dark:bg-blue-950/30 rounded-full mb-6">
          <span className="text-3xl font-bold text-blue-600">{score}</span>
          <span className="text-muted-foreground">из</span>
          <span className="text-3xl font-bold">{sentences.length}</span>
        </div>
        
        <div className="flex justify-center">
          <Button onClick={restart} className="gap-2">
            <RotateCcw className="w-4 h-4" />
            Повторить
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6 text-foreground">
      {/* Progress header */}
      <div className="space-y-3">
        <div className="flex justify-between items-center text-sm">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-blue-500/10 text-blue-600 rounded-full font-medium">
              {currentIndex + 1} / {sentences.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span className="font-bold text-lg">{score}</span>
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Language indicator with swap */}
      <div className="flex items-center justify-center gap-3">
        <span className="px-4 py-2 bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-xl font-medium shadow">
          {isSwapped ? targetLang : sourceLang}
        </span>
        <button
          type="button"
          onClick={() => setIsSwapped((s) => !s)}
          className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 flex items-center justify-center shadow-lg shadow-purple-500/20 hover:scale-110 active:scale-95 transition-transform"
          aria-label="Поменять языки местами"
          title="Поменять языки местами"
        >
          <ArrowLeftRight className="w-5 h-5 text-white" />
        </button>
        <span className="px-4 py-2 bg-gradient-to-r from-blue-500/10 to-purple-500/10 text-blue-600 dark:text-blue-400 rounded-xl font-medium shadow">
          {isSwapped ? sourceLang : targetLang}
        </span>
      </div>

      {/* Source sentence card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="space-y-4"
        >
          <div className="relative overflow-hidden p-8 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/50 dark:to-purple-950/50 rounded-2xl border shadow-lg">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-blue-500/10 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
            {languageProfileId && (
              <div className="absolute top-2 right-2 z-20">
                <CorrectSentenceButton
                  originalText={`${currentSentence.source} → ${currentSentence.target}`}
                  languageProfileId={languageProfileId}
                  courseId={courseId ?? null}
                  moduleId={moduleId ?? null}
                  lessonId={lessonId ?? null}
                  exerciseType="translation"
                  variant="button"
                  className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm shadow-md hover:bg-white"
                />
              </div>
            )}
            <p className="text-2xl font-medium text-center relative z-10">
              {currentSentence.source}
            </p>
          </div>

          {/* Answer textarea */}
          <div className="relative">
            <Textarea
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="Введите перевод..."
              className={`text-lg min-h-[120px] resize-none border-2 transition-all ${
                showResult
                  ? isCorrect
                    ? "border-green-500 bg-green-500/5"
                    : "border-red-500 bg-red-500/5"
                  : showRetry
                    ? "border-amber-500 bg-amber-500/5"
                    : "border-border focus:border-primary"
              }`}
              disabled={showResult}
            />
            {showResult && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className={`absolute -right-2 -top-2 w-8 h-8 rounded-full flex items-center justify-center shadow-lg ${
                  isCorrect ? "bg-green-500" : "bg-red-500"
                }`}
              >
                {isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 text-white" />
                ) : (
                  <XCircle className="w-5 h-5 text-white" />
                )}
              </motion.div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Retry feedback with char diff */}
      <AnimatePresence>
        {showRetry && diffResult && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 border border-amber-500/30 space-y-3"
          >
            <div className="flex items-center gap-3 text-amber-600">
              <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-lg">Почти! Попробуй ещё раз</span>
            </div>
            <CharDiffDisplay diffs={diffResult.diffs} correctAnswer={currentSentence.target} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result feedback with char diff */}
      <AnimatePresence>
        {showResult && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`p-5 rounded-2xl space-y-3 ${
              isCorrect 
                ? "bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30" 
                : "bg-gradient-to-r from-red-500/20 to-rose-500/20 border border-red-500/30"
            }`}
          >
            <div className={`flex items-center gap-3 ${isCorrect ? "text-green-600" : "text-red-600"}`}>
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isCorrect ? "bg-green-500" : "bg-red-500"}`}>
                {isCorrect ? (
                  <CheckCircle2 className="w-6 h-6 text-white" />
                ) : (
                  <XCircle className="w-6 h-6 text-white" />
                )}
              </div>
              <span className="font-bold text-lg">{isCorrect ? "Отлично!" : "Не совсем верно"}</span>
            </div>
            {!isCorrect && diffResult && (
              <CharDiffDisplay diffs={diffResult.diffs} correctAnswer={currentSentence.target} />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action button */}
      <div className="flex justify-center gap-3 sticky bottom-0 pt-4 pb-2 bg-gradient-to-t from-background via-background to-transparent -mx-6 px-6">
        {showRetry ? (
          <Button
            onClick={handleRetry}
            size="lg"
            variant="ghost"
            className="px-8 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-lg shadow-amber-500/25 text-white hover:text-white"
          >
            Попробовать ещё раз
          </Button>
        ) : !showResult ? (
          <Button
            onClick={checkAnswer}
            disabled={!userAnswer.trim()}
            size="lg"
            variant="ghost"
            className="px-8 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg shadow-purple-500/25 text-white hover:text-white"
          >
            Проверить
          </Button>
        ) : null}
      </div>
    </div>
  );
}
