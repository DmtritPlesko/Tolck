import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trophy,
  Sparkles,
  MessageCircle,
  Lightbulb,
  Check,
  CheckCheck,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import taksikAvatar from "@/assets/taksik.jpeg.asset.json";

interface DialogueOption {
  id: string;
  text: string;
}

interface DialogueItem {
  word?: string;
  translation?: string;
  level?: string;
  question: string;
  word_in?: "question" | "answer" | "both";
  options: DialogueOption[];
  correct: string;
  explanation?: string;
}

interface DialogueChoiceExerciseProps {
  settings: {
    items?: DialogueItem[];
  };
  onComplete?: (score: number, total: number) => void;
}

function HighlightWord({ text, word }: { text: string; word?: string }) {
  if (!word) return <>{text}</>;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try {
    const re = new RegExp(`(${escaped})`, "gi");
    const split = text.split(re);
    return (
      <>
        {split.map((chunk, idx) =>
          idx % 2 === 1 ? (
            <span key={idx} className="font-bold underline decoration-2 underline-offset-2">
              {chunk}
            </span>
          ) : (
            <span key={idx}>{chunk}</span>
          ),
        )}
      </>
    );
  } catch {
    return <>{text}</>;
  }
}

// Deterministic-ish "time" label for messages so it doesn't shift on rerender.
function useNowLabel() {
  return useMemo(() => {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }, []);
}

export function DialogueChoiceExercise({ settings, onComplete }: DialogueChoiceExerciseProps) {
  const items = useMemo<DialogueItem[]>(() => {
    const raw = Array.isArray(settings?.items) ? settings.items : [];
    return raw
      .map((item) => {
        if (!item || !item.question || !Array.isArray(item.options)) return null;
        const options = item.options
          .map((o, i) => ({
            id: String(o?.id || String.fromCharCode(65 + i)).trim().toUpperCase(),
            text: String(o?.text ?? "").trim(),
          }))
          .filter((o) => o.text);
        if (options.length < 2) return null;
        const correct = String(item.correct || "").trim().toUpperCase();
        if (!options.some((o) => o.id === correct)) return null;
        return {
          word: item.word,
          translation: item.translation,
          level: item.level,
          question: item.question,
          word_in: item.word_in === "answer" || item.word_in === "both" ? item.word_in : "question",
          options,
          correct,
          explanation: item.explanation,
        } as DialogueItem;
      })
      .filter((i): i is DialogueItem => !!i);
  }, [settings]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();
  const scrollRef = useRef<HTMLDivElement>(null);
  const timeLabel = useNowLabel();

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <MessageCircle className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет диалогов для упражнения</p>
      </div>
    );
  }

  const item = items[currentIdx];
  const isLast = currentIdx === items.length - 1;
  const progress = ((currentIdx + (showAnswer ? 1 : 0)) / items.length) * 100;
  const highlightInQuestion = item.word_in === "question" || item.word_in === "both";
  const highlightInAnswer = item.word_in === "answer" || item.word_in === "both";
  const selectedOption = selected ? item.options.find((o) => o.id === selected) : null;
  const userIsCorrect = !!selected && selected === item.correct;

  const handleSelect = (id: string) => {
    if (showAnswer) return;
    setSelected(id);
    // typing indicator before revealing the feedback bubble
    setIsTyping(true);
    window.setTimeout(() => {
      setIsTyping(false);
      setShowAnswer(true);
      if (id === item.correct) onCorrectAnswer();
      else onWrongAnswer();
    }, 650);
  };

  useEffect(() => {
    if (selected === item.correct && showAnswer) setScore((s) => s + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAnswer]);

  useEffect(() => {
    if (!showAnswer || !selected) return;
    if (selected === item.correct) {
      const t = setTimeout(() => handleNext(), 1500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAnswer, selected]);

  // Auto-scroll chat to bottom on state change
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [selected, showAnswer, isTyping, currentIdx]);

  const handleNext = () => {
    setSelected(null);
    setShowAnswer(false);
    setIsTyping(false);
    if (!isLast) {
      setCurrentIdx(currentIdx + 1);
    } else {
      setIsComplete(true);
      onExerciseComplete();
      onComplete?.(score + (userIsCorrect ? 0 : 0), items.length);
    }
  };

  const restart = () => {
    setCurrentIdx(0);
    setSelected(null);
    setScore(0);
    setShowAnswer(false);
    setIsTyping(false);
    setIsComplete(false);
  };

  if (isComplete) {
    const percentage = Math.round((score / items.length) * 100);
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
        <h3 className="text-2xl font-bold mb-2 text-green-600 dark:text-green-400">Диалоги завершены!</h3>
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-green-50 dark:bg-green-950/30 rounded-full mb-6">
          <span className="text-3xl font-bold text-green-600">{score}</span>
          <span className="text-muted-foreground">из</span>
          <span className="text-3xl font-bold">{items.length}</span>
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
    <div className="space-y-4 text-foreground">
      {/* Progress header */}
      <div className="space-y-2">
        <div className="flex justify-between items-center text-sm">
          <span className="px-3 py-1 bg-primary/10 text-primary rounded-full font-medium">
            {currentIdx + 1} / {items.length}
          </span>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span className="font-bold text-lg">{score}</span>
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Chat window */}
      <div className="rounded-3xl border-2 border-border/60 shadow-xl overflow-hidden bg-card">
        {/* Chat header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b bg-gradient-to-r from-primary to-primary/80 text-primary-foreground">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-primary-foreground/20 backdrop-blur overflow-hidden">
              <img
                src={taksikAvatar.url}
                alt="Таксик"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-400 border-2 border-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-tight truncate">Таксик</p>
            <p className="text-xs opacity-80 leading-tight">онлайн</p>
          </div>
          <MessageCircle className="w-5 h-5 opacity-80" />
        </div>

        {/* Messages area */}
        <div
          ref={scrollRef}
          className="relative px-3 sm:px-5 py-4 sm:py-5 min-h-[260px] sm:min-h-[320px] max-h-[70dvh] sm:max-h-[520px] overflow-y-auto"
          style={{
            backgroundColor: "hsl(var(--muted) / 0.4)",
            backgroundImage:
              "radial-gradient(hsl(var(--primary) / 0.06) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          <div className="space-y-3">
            <AnimatePresence mode="wait">
              <motion.div
                key={`q-${currentIdx}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex items-end gap-2"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shrink-0 shadow overflow-hidden">
                  <img
                    src={taksikAvatar.url}
                    alt="Таксик"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="max-w-[80%]">
                  <div className="relative px-4 py-2.5 bg-card rounded-2xl rounded-bl-md shadow-sm border">
                    <p className="text-[15px] leading-relaxed">
                      {highlightInQuestion ? (
                        <HighlightWord text={item.question} word={item.word} />
                      ) : (
                        item.question
                      )}
                    </p>
                    <div className="flex justify-end mt-1">
                      <span className="text-[10px] text-muted-foreground">{timeLabel}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* User's chosen reply bubble */}
            <AnimatePresence>
              {selectedOption && (
                <motion.div
                  key={`a-${currentIdx}-${selectedOption.id}`}
                  initial={{ opacity: 0, y: 12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 22 }}
                  className="flex justify-end"
                >
                  <div className="max-w-[80%]">
                    <div
                      className={`relative px-4 py-2.5 rounded-2xl rounded-br-md shadow-sm ${
                        showAnswer
                          ? userIsCorrect
                            ? "bg-green-500 text-white"
                            : "bg-red-500 text-white"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      <p className="text-[15px] leading-relaxed">
                        {highlightInAnswer ? (
                          <HighlightWord text={selectedOption.text} word={item.word} />
                        ) : (
                          selectedOption.text
                        )}
                      </p>
                      <div className="flex items-center justify-end gap-1 mt-1">
                        <span className="text-[10px] opacity-80">{timeLabel}</span>
                        {showAnswer ? (
                          userIsCorrect ? (
                            <CheckCheck className="w-3.5 h-3.5 opacity-90" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 opacity-90" />
                          )
                        ) : (
                          <Check className="w-3.5 h-3.5 opacity-70" />
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Typing indicator */}
            <AnimatePresence>
              {isTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-end gap-2"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shrink-0 shadow overflow-hidden">
                    <img
                      src={taksikAvatar.url}
                      alt="Таксик"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-4 py-3 bg-card rounded-2xl rounded-bl-md border shadow-sm">
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="w-2 h-2 rounded-full bg-muted-foreground/60"
                          animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
                          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Feedback bubble (from tutor) */}
            <AnimatePresence>
              {showAnswer && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex items-end gap-2"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shrink-0 shadow overflow-hidden">
                    <img
                      src={taksikAvatar.url}
                      alt="Таксик"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="max-w-[85%]">
                    <div
                      className={`relative px-4 py-2.5 rounded-2xl rounded-bl-md shadow-sm border ${
                        userIsCorrect
                          ? "bg-green-50 dark:bg-green-950/40 border-green-500/30"
                          : "bg-amber-50 dark:bg-amber-950/40 border-amber-500/30"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {userIsCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-green-600" />
                        ) : (
                          <Lightbulb className="w-4 h-4 text-amber-600" />
                        )}
                        <p
                          className={`text-sm font-bold ${
                            userIsCorrect
                              ? "text-green-700 dark:text-green-300"
                              : "text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {userIsCorrect ? "Правильно! 🎉" : "Не совсем — вот подсказка"}
                        </p>
                      </div>
                      {!userIsCorrect && (
                        <p className="text-sm mt-1 leading-relaxed">
                          Правильный ответ:{" "}
                          <span className="font-semibold">
                            {item.options.find((o) => o.id === item.correct)?.text}
                          </span>
                        </p>
                      )}
                      {item.explanation && (
                        <p className="text-sm text-muted-foreground leading-relaxed mt-1">
                          {item.explanation}
                        </p>
                      )}
                      <div className="flex justify-end mt-1">
                        <span className="text-[10px] text-muted-foreground">{timeLabel}</span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Reply composer with suggested options */}
        <div className="border-t bg-card px-3 sm:px-4 py-3">
          {!showAnswer && !isTyping && (
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2 font-semibold">
              Выбери ответ
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {item.options.map((option, idx) => {
              const isCorrectOption = option.id === item.correct;
              const isSelected = option.id === selected;
              const correct = showAnswer && isCorrectOption;
              const wrong = showAnswer && isSelected && !isCorrectOption;
              const dimmed = showAnswer && !correct && !wrong;

              return (
                <motion.button
                  key={option.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: dimmed ? 0.45 : 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.05 }}
                  whileHover={!showAnswer ? { scale: 1.03 } : {}}
                  whileTap={!showAnswer ? { scale: 0.97 } : {}}
                  onClick={() => handleSelect(option.id)}
                  disabled={showAnswer || isTyping}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-medium border-2 transition-colors max-w-full ${
                    correct
                      ? "bg-green-500 text-white border-green-500"
                      : wrong
                      ? "bg-red-500 text-white border-red-500"
                      : isSelected
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-muted/60 border-transparent hover:border-primary/40 hover:bg-primary/5"
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      correct || wrong
                        ? "bg-white/25 text-white"
                        : "bg-background text-muted-foreground"
                    }`}
                  >
                    {option.id}
                  </span>
                  <span className="truncate">{option.text}</span>
                  {correct && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  {wrong && <XCircle className="w-4 h-4 shrink-0" />}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Prominent next-step action after incorrect answer */}
        {showAnswer && !userIsCorrect && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            className="border-t bg-card px-4 py-4 sm:px-6 sm:py-5"
          >
            <Button
              size="lg"
              onClick={handleNext}
              className="w-full rounded-2xl text-base font-bold shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all"
            >
              Далее
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
