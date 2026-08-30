import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, Lightbulb, Sparkles, Trophy, RefreshCw, Keyboard, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { textsMatch, getCharDiff } from "@/lib/textUtils";
import { CharDiffDisplay } from "./CharDiffDisplay";

interface FillBlanksExerciseProps {
  settings: {
    mode?: "type" | "choose";
    sentences: Array<{
      text: string;
      answer: string;
      hint?: string;
      options?: string[];
    }>;
  };
  onComplete?: (score: number, total: number) => void;
}

export function FillBlanksExercise({ settings, onComplete }: FillBlanksExerciseProps) {
  const mode: "type" | "choose" = settings?.mode === "choose" ? "choose" : "type";

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [showRetry, setShowRetry] = useState(false);
  const [diffResult, setDiffResult] = useState<ReturnType<typeof getCharDiff> | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();

  const sentences = settings?.sentences || [];
  const currentSentence = sentences[currentIndex];
  const progress = ((currentIndex + (showResult ? 1 : 0)) / sentences.length) * 100;

  // Build options for "choose" mode: correct answer + up to 3 distractors
  // taken from the other sentences' answers, deterministically shuffled.
  const options = useMemo(() => {
    if (!currentSentence) return [] as string[];
    const correct = currentSentence.answer;
    const seed = currentIndex + 1;

    // Use custom distractors if provided by the teacher
    const customDistractors = (currentSentence.options || [])
      .map((o) => (o || "").trim())
      .filter((o) => o && !textsMatch(o, correct));

    let pool: string[];
    if (customDistractors.length > 0) {
      pool = Array.from(new Set(customDistractors));
    } else {
      pool = Array.from(
        new Set(
          sentences
            .map((s) => s.answer)
            .filter((a) => a && a.trim() && !textsMatch(a, correct))
        )
      );
    }

    const shuffledPool = pool
      .map((v, i) => ({ v, k: ((i + 1) * 9301 + seed * 49297) % 233280 }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.v);
    const all = [correct, ...shuffledPool.slice(0, 3)];
    return all
      .map((v, i) => ({ v, k: ((i + 7) * 1103515 + seed * 12345) % 2147483 }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.v);
  }, [currentSentence, sentences, currentIndex]);

  const checkAnswer = () => {
    const correct = textsMatch(userAnswer, currentSentence.answer);
    
    if (correct) {
      setIsCorrect(true);
      setShowResult(true);
      setDiffResult(null);
      setScore(score + 1);
      onCorrectAnswer();
      return;
    }

    const diff = getCharDiff(userAnswer.trim(), currentSentence.answer.trim());
    setDiffResult(diff);

    if (diff.isMinorError && attempt === 1) {
      setShowRetry(true);
      onWrongAnswer();
      return;
    }

    setIsCorrect(false);
    setShowResult(true);
    onWrongAnswer();
  };

  const chooseAnswer = (option: string) => {
    if (showResult) return;
    setSelectedOption(option);
    setUserAnswer(option);
    const correct = textsMatch(option, currentSentence.answer);
    setIsCorrect(correct);
    setShowResult(true);
    if (correct) {
      setDiffResult(null);
      setScore(score + 1);
      onCorrectAnswer();
    } else {
      onWrongAnswer();
    }
  };

  const handleRetry = () => {
    setAttempt(2);
    setShowRetry(false);
    setDiffResult(null);
    setUserAnswer("");
    setSelectedOption(null);
  };

  const nextSentence = () => {
    if (currentIndex < sentences.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setUserAnswer("");
      setShowResult(false);
      setShowHint(false);
      setShowRetry(false);
      setDiffResult(null);
      setAttempt(1);
      setSelectedOption(null);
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
      setSelectedOption(null);
    }, 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResult, isCorrect]);

  const restart = () => {
    setCurrentIndex(0);
    setUserAnswer("");
    setShowResult(false);
    setIsCorrect(false);
    setScore(0);
    setCompleted(false);
    setShowHint(false);
    setShowRetry(false);
    setDiffResult(null);
    setAttempt(1);
    setSelectedOption(null);
  };


  if (sentences.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Sparkles className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет предложений для упражнения</p>
      </div>
    );
  }

  if (completed) {
    const percentage = Math.round((score / sentences.length) * 100);
    const emoji = percentage >= 80 ? "🎉" : percentage >= 50 ? "👍" : "💪";
    
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <div className="relative inline-block mb-6">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
            <Trophy className="w-12 h-12 text-white" />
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
        
        <h3 className="text-2xl font-bold mb-2 text-primary">
          Упражнение завершено!
        </h3>
        
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-green-50 dark:bg-green-950/30 rounded-full mb-6">
          <span className="text-3xl font-bold text-green-600">{score}</span>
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

  const parts = currentSentence.text.split("___");

  return (
    <div className="space-y-6 text-foreground">
      {/* Progress header */}
      <div className="space-y-3">
        <div className="flex justify-between items-center text-sm">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-medium">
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




      {/* Main exercise card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border shadow-lg"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-primary/10 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
          
          <div className="relative p-8">
            <p className="text-xl md:text-2xl text-center leading-relaxed">
              <span className="text-foreground/80">{parts[0]}</span>
              <span className="inline-flex items-center mx-2 min-w-[120px] align-middle">
                {mode === "type" ? (
                  <Input
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    placeholder="..."
                    className={`text-center text-lg font-bold border-2 transition-all ${
                      showResult
                        ? isCorrect
                          ? "border-green-500 bg-green-500/10 text-green-600"
                          : "border-red-500 bg-red-500/10 text-red-600"
                        : showRetry
                          ? "border-amber-500 bg-amber-500/10 text-amber-600"
                          : "border-primary/30 focus:border-primary bg-white dark:bg-slate-950"
                    }`}
                    disabled={showResult}
                    onKeyDown={(e) => e.key === "Enter" && !showResult && !showRetry && userAnswer.trim() && checkAnswer()}
                  />
                ) : (
                  <span
                    className={`inline-flex items-center justify-center min-w-[140px] px-4 py-2 rounded-xl border-2 text-lg font-bold transition-all ${
                      showResult
                        ? isCorrect
                          ? "border-green-500 bg-green-500/10 text-green-600"
                          : "border-red-500 bg-red-500/10 text-red-600"
                        : selectedOption
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-dashed border-primary/40 text-muted-foreground bg-white/60 dark:bg-slate-950/60"
                    }`}
                  >
                    {selectedOption || "..."}
                  </span>
                )}
              </span>

              <span className="text-foreground/80">{parts[1]}</span>
            </p>
          </div>

          {/* Hint section */}
          {currentSentence.hint && !showResult && !showRetry && (
            <div className="px-8 pb-6">
              <AnimatePresence>
                {showHint ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center justify-center gap-2 p-3 bg-amber-500/10 rounded-xl"
                  >
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      {currentSentence.hint}
                    </span>
                  </motion.div>
                ) : (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={() => setShowHint(true)}
                    className="w-full p-3 text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2"
                  >
                    <Lightbulb className="w-4 h-4" />
                    Показать подсказку
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Options grid (choose mode) */}
      {mode === "choose" && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.08 }
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          {options.map((option, i) => {
            const isPickedCorrect = showResult && option === selectedOption && isCorrect;
            const isPickedWrong = showResult && option === selectedOption && !isCorrect;
            const isCorrectAnswer = showResult && !isCorrect && textsMatch(option, currentSentence.answer);
            const isSelectedBeforeResult = !showResult && selectedOption === option;
            return (
              <motion.button
                key={`${currentIndex}-${i}-${option}`}
                onClick={() => chooseAnswer(option)}
                disabled={showResult}
                variants={{
                  hidden: { opacity: 0, y: 16, scale: 0.96 },
                  visible: { opacity: 1, y: 0, scale: 1 }
                }}
                transition={{ type: "spring", stiffness: 300, damping: 24 }}
                whileHover={!showResult && selectedOption !== option ? { scale: 1.02, y: -2 } : {}}
                whileTap={!showResult ? { scale: 0.98 } : {}}
                className={`relative group p-5 rounded-2xl border-2 text-left transition-all duration-200 ${
                  isPickedCorrect
                    ? "border-green-500 bg-green-500/10 shadow-lg shadow-green-500/20"
                    : isPickedWrong
                      ? "border-red-500 bg-red-500/10 shadow-lg shadow-red-500/20"
                      : isCorrectAnswer
                        ? "border-green-500/60 bg-green-500/5"
                        : isSelectedBeforeResult
                          ? "border-primary bg-primary/10 shadow-lg shadow-primary/20 ring-2 ring-primary/30"
                          : "border-border/60 bg-card hover:border-primary/50 hover:bg-primary/5 hover:shadow-md"
                } ${showResult ? "cursor-default" : "cursor-pointer"}`}
              >
                <div className="flex items-center gap-4">
                  <span className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold transition-all duration-200 ${
                    isPickedCorrect || isCorrectAnswer
                      ? "bg-green-500 text-white shadow-md shadow-green-500/30"
                      : isPickedWrong
                        ? "bg-red-500 text-white shadow-md shadow-red-500/30"
                        : isSelectedBeforeResult
                          ? "bg-primary text-white shadow-md shadow-primary/30"
                          : "bg-muted text-muted-foreground group-hover:bg-primary/15 group-hover:text-primary"
                  }`}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className={`flex-1 text-base font-medium leading-snug ${
                    isPickedCorrect || isCorrectAnswer
                      ? "text-green-700 dark:text-green-400"
                      : isPickedWrong
                        ? "text-red-700 dark:text-red-400"
                        : isSelectedBeforeResult
                          ? "text-primary"
                          : "text-foreground"
                  }`}>
                    {option}
                  </span>
                  {isPickedCorrect && (
                    <motion.div
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    >
                      <CheckCircle2 className="w-6 h-6 text-green-600 flex-shrink-0" />
                    </motion.div>
                  )}
                  {isPickedWrong && (
                    <motion.div
                      initial={{ scale: 0, rotate: 45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    >
                      <XCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
                    </motion.div>
                  )}
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      )}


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
            <CharDiffDisplay diffs={diffResult.diffs} correctAnswer={currentSentence.answer} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Result feedback */}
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
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isCorrect ? "bg-green-500" : "bg-red-500"}`}>
                {isCorrect ? (
                  <CheckCircle2 className="w-6 h-6 text-white" />
                ) : (
                  <XCircle className="w-6 h-6 text-white" />
                )}
              </div>
              <span className={`text-lg font-bold ${isCorrect ? "text-green-600" : "text-red-600"}`}>
                {isCorrect ? "Правильно!" : "Неверно"}
              </span>
            </div>
            {!isCorrect && diffResult && (
              <CharDiffDisplay diffs={diffResult.diffs} correctAnswer={currentSentence.answer} />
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
        ) : !showResult && mode === "type" ? (
          <Button
            onClick={checkAnswer}
            disabled={!userAnswer.trim()}
            size="lg"
            variant="ghost"
            className="px-8 bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 shadow-lg shadow-primary/25 text-white hover:text-white"
          >
            Проверить
          </Button>
        ) : null}

      </div>
    </div>
  );
}
