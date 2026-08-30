import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, Trophy, Sparkles, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { textsMatch } from "@/lib/textUtils";

interface QuizExerciseProps {
  settings: {
    questions?: Array<{ question: string; options: string[]; correct: string }>;
  };
  onComplete?: (score: number, total: number) => void;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export function QuizExercise({ settings, onComplete }: QuizExerciseProps) {
  // Sanitize: ensure each question's `correct` value exists among `options`.
  // If the AI returned a correct answer that doesn't match any option, inject it
  // so the quiz remains solvable. Also shuffle options so the correct answer
  // is not always under letter "A" (AI tends to place it first).
  const shuffle = <T,>(arr: T[]): T[] => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const [questions] = useState(() =>
    (settings?.questions || [])
      .map((raw) => {
        if (!raw || !Array.isArray(raw.options) || !raw.correct) return null;
        const options = raw.options
          .map((o) => (typeof o === "string" ? o : String(o ?? "")).trim())
          .filter(Boolean);
        const correct = String(raw.correct).trim();
        const hasMatch = options.some((o) => textsMatch(o, correct));
        const finalOptions = hasMatch ? options : [...options, correct];
        if (finalOptions.length < 2) return null;
        return { question: raw.question, options: shuffle(finalOptions), correct };
      })
      .filter((q): q is { question: string; options: string[]; correct: string } => !!q)
  );
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();

  if (questions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <HelpCircle className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет вопросов для теста</p>
      </div>
    );
  }

  const q = questions[currentQ];
  const isLast = currentQ === questions.length - 1;
  const progress = ((currentQ + (showAnswer ? 1 : 0)) / questions.length) * 100;

  const isOptionCorrect = (option: string) => textsMatch(option, q.correct);

  const handleSelect = (option: string) => {
    if (showAnswer) return;
    setSelected(option);
    setShowAnswer(true);
    if (isOptionCorrect(option)) {
      setScore((s) => s + 1);
      onCorrectAnswer();
    } else {
      onWrongAnswer();
    }
  };

  // Auto-advance on correct, auto-reset on wrong to allow retry
  useEffect(() => {
    if (!showAnswer || !selected) return;
    if (isOptionCorrect(selected)) {
      const t = setTimeout(() => handleNext(), 900);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setSelected(null);
      setShowAnswer(false);
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAnswer, selected]);

  const handleNext = () => {
    setSelected(null);
    setShowAnswer(false);
    if (!isLast) {
      setCurrentQ(currentQ + 1);
    } else {
      setIsComplete(true);
      onExerciseComplete();
      onComplete?.(score + (selected && isOptionCorrect(selected) ? 1 : 0), questions.length);
    }
  };

  const restart = () => {
    setCurrentQ(0);
    setSelected(null);
    setScore(0);
    setShowAnswer(false);
    setIsComplete(false);
  };

  if (isComplete) {
    const finalScore = score;
    const percentage = Math.round((finalScore / questions.length) * 100);
    const emoji = percentage >= 90 ? "🏆" : percentage >= 70 ? "🎯" : percentage >= 50 ? "👍" : "💪";

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <div className="relative inline-block mb-6">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-emerald-400 to-green-600 flex items-center justify-center shadow-lg shadow-green-500/30">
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

        <h3 className="text-2xl font-bold mb-2 text-green-600 dark:text-green-400">
          Тест завершён!
        </h3>

        <div className="inline-flex items-center gap-2 px-6 py-3 bg-green-50 dark:bg-green-950/30 rounded-full mb-2">
          <span className="text-3xl font-bold text-green-600">{finalScore}</span>
          <span className="text-muted-foreground">из</span>
          <span className="text-3xl font-bold">{questions.length}</span>
        </div>

        <p className="text-sm text-muted-foreground mb-6">
          {percentage >= 90
            ? "Отлично! Превосходный результат!"
            : percentage >= 70
            ? "Хорошо! Ты отлично справился!"
            : percentage >= 50
            ? "Неплохо! Можно ещё лучше."
            : "Попробуй ещё раз — у тебя получится!"}
        </p>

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
            <span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-medium">
              {currentQ + 1} / {questions.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span className="font-bold text-lg">{score}</span>
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentQ}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="space-y-5"
        >
          {/* Question card */}
          <div className="relative overflow-hidden p-6 md:p-8 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 rounded-2xl border shadow-lg">
            <div className="absolute top-0 right-0 w-28 h-28 bg-gradient-to-bl from-primary/10 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
            <p className="text-lg md:text-xl font-medium text-center relative z-10 leading-relaxed">
              {q.question}
            </p>
          </div>

          {/* Options */}
          <div className="grid gap-3">
            {q.options.map((option, idx) => {
              const userIsCorrect = !!selected && isOptionCorrect(selected);
              const correct = showAnswer && isOptionCorrect(option) && userIsCorrect;
              const wrong = showAnswer && option === selected && !isOptionCorrect(option);
              const isSelected = option === selected;
              const dimmed = showAnswer && !correct && !wrong && userIsCorrect;

              return (
                <motion.button
                  key={idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: dimmed ? 0.55 : 1, x: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.06 }}
                  whileHover={!showAnswer ? { scale: 1.015 } : {}}
                  whileTap={!showAnswer ? { scale: 0.985 } : {}}
                  onClick={() => handleSelect(option)}
                  disabled={showAnswer}
                  className={`relative flex items-center gap-3 w-full p-4 rounded-2xl text-left font-medium transition-colors duration-200 ${
                    correct
                      ? "bg-green-500/15 border-2 border-green-500 text-green-700 dark:text-green-400"
                      : wrong
                      ? "bg-red-500/15 border-2 border-red-500 text-red-700 dark:text-red-400"
                      : isSelected
                      ? "bg-primary/10 border-2 border-primary"
                      : "bg-card border-2 border-transparent hover:border-primary/30 shadow-sm hover:shadow-md"
                  }`}
                >
                  {/* Letter badge */}
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 transition-colors duration-200 ${
                      correct
                        ? "bg-green-500 text-white"
                        : wrong
                        ? "bg-red-500 text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {OPTION_LETTERS[idx] || idx + 1}
                  </span>

                  <span className="flex-1">{option}</span>

                  {/* Result icon */}
                  {correct && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    >
                      <CheckCircle2 className="w-6 h-6 text-green-500 shrink-0" />
                    </motion.div>
                  )}
                  {wrong && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                    >
                      <XCircle className="w-6 h-6 text-red-500 shrink-0" />
                    </motion.div>
                  )}
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Result feedback */}
      <AnimatePresence>
        {showAnswer && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className={`flex items-center gap-3 p-4 rounded-2xl ${
              selected && isOptionCorrect(selected)
                ? "bg-green-500/15 border border-green-500/30"
                : "bg-red-500/15 border border-red-500/30"
            }`}
          >
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                selected && isOptionCorrect(selected) ? "bg-green-500" : "bg-red-500"
              }`}
            >
              {selected && isOptionCorrect(selected) ? (
                <CheckCircle2 className="w-5 h-5 text-white" />
              ) : (
                <XCircle className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <span
                className={`font-bold text-lg ${
                  selected && isOptionCorrect(selected) ? "text-green-600" : "text-red-600"
                }`}
              >
                {selected && isOptionCorrect(selected) ? "Правильно!" : "Неверно, попробуй ещё раз"}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
