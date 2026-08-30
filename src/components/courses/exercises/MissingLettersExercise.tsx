import { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, PenLine, Trophy, Sparkles, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
interface MissingLettersExerciseProps {
  settings: {
    words: Array<{
      word: string;
      translation: string;
      hiddenIndices?: number[];
    }>;
    hidePercentage?: number;
  };
  onComplete?: (score: number, total: number) => void;
}

export function MissingLettersExercise({ settings, onComplete }: MissingLettersExerciseProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [letterInputs, setLetterInputs] = useState<string[]>([]);
  const [hiddenIndices, setHiddenIndices] = useState<number[]>([]);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const [showRetry, setShowRetry] = useState(false);
  const [wrongLetterIndices, setWrongLetterIndices] = useState<number[]>([]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  
  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();

  // Strip ONLY standalone stress marks (´) so they don't become required input.
  // IMPORTANT: must preserve precomposed letters like ä, ö, ü, ñ, é — do NOT NFD-decompose.
  const stripStressMarks = (s: string) =>
    (s || "")
      .normalize("NFC")
      .replace(/[\u00B4\u02B9\u02CA\u0301]/g, "");

  const words = useMemo(
    () => (settings?.words || []).map((w) => ({ ...w, word: stripStressMarks(w.word) })),
    [settings?.words]
  );
  const hidePercentage = settings?.hidePercentage || 40;
  const currentWord = words[currentIndex];
  const progress = ((currentIndex + (showResult ? 1 : 0)) / words.length) * 100;

  useEffect(() => {
    if (currentWord) {
      initializeWord();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, words]);

  const initializeWord = () => {
    const word = currentWord.word;
    let indices: number[];

    if (currentWord.hiddenIndices && currentWord.hiddenIndices.length > 0) {
      indices = currentWord.hiddenIndices.filter(i => word[i] !== ' ');
    } else {
      const letterIndices = Array.from({ length: word.length }, (_, i) => i).filter(i => word[i] !== ' ');
      const numToHide = Math.max(1, Math.floor(letterIndices.length * hidePercentage / 100));
      indices = letterIndices
        .sort(() => Math.random() - 0.5)
        .slice(0, numToHide)
        .sort((a, b) => a - b);
    }

    setHiddenIndices(indices);
    setLetterInputs(new Array(indices.length).fill(""));
    inputRefs.current = new Array(indices.length).fill(null);
    
    // Focus first input after render
    setTimeout(() => inputRefs.current[0]?.focus(), 100);
  };

  const handleInputChange = (index: number, value: string) => {
    const newInputs = [...letterInputs];
    newInputs[index] = value.slice(-1);
    setLetterInputs(newInputs);

    // Auto-focus next input
    if (value && index < letterInputs.length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !letterInputs[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === "Enter" && letterInputs.every(l => l)) {
      checkAnswer();
    }
  };

  const checkAnswer = () => {
    const word = currentWord.word;
    let wrongIndices: number[] = [];

    hiddenIndices.forEach((wordIdx, inputIdx) => {
      if (letterInputs[inputIdx]?.toLowerCase() !== word[wordIdx].toLowerCase()) {
        wrongIndices.push(inputIdx);
      }
    });

    const allCorrect = wrongIndices.length === 0;

    if (allCorrect) {
      setIsCorrect(true);
      setShowResult(true);
      setScore(score + 1);
      onCorrectAnswer();
      return;
    }

    setWrongLetterIndices(wrongIndices);

    // If only 1 letter wrong and first attempt — offer retry
    if (wrongIndices.length === 1 && attempt === 1) {
      setShowRetry(true);
      onWrongAnswer();
      return;
    }

    setIsCorrect(false);
    setShowResult(true);
    onWrongAnswer();
  };

  const handleRetry = () => {
    setAttempt(2);
    setShowRetry(false);
    setWrongLetterIndices([]);
    // Clear only wrong inputs, keep correct ones
    const newInputs = [...letterInputs];
    wrongLetterIndices.forEach((idx) => {
      newInputs[idx] = "";
    });
    setLetterInputs(newInputs);
    // Focus the first wrong input
    setTimeout(() => {
      if (wrongLetterIndices.length > 0) {
        inputRefs.current[wrongLetterIndices[0]]?.focus();
      }
    }, 100);
  };

  const nextWord = () => {
    if (currentIndex < words.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setShowResult(false);
      setShowRetry(false);
      setWrongLetterIndices([]);
      setAttempt(1);
    } else {
      setCompleted(true);
      onExerciseComplete();
      onComplete?.(score + (isCorrect ? 0 : 0), words.length);
    }
  };

  // Auto-advance on correct, auto-reset wrong letters for retry
  useEffect(() => {
    if (!showResult) return;
    if (isCorrect) {
      const t = setTimeout(() => nextWord(), 1000);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      // Clear all wrong letters, keep correct
      const word = currentWord.word;
      const newInputs = [...letterInputs];
      hiddenIndices.forEach((wordIdx, inputIdx) => {
        if (letterInputs[inputIdx]?.toLowerCase() !== word[wordIdx].toLowerCase()) {
          newInputs[inputIdx] = "";
        }
      });
      setLetterInputs(newInputs);
      setShowResult(false);
      setIsCorrect(false);
      setWrongLetterIndices([]);
      setTimeout(() => {
        const firstEmpty = newInputs.findIndex(v => !v);
        if (firstEmpty >= 0) inputRefs.current[firstEmpty]?.focus();
      }, 50);
    }, 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResult, isCorrect]);

  const restart = () => {
    setCurrentIndex(0);
    setShowResult(false);
    setIsCorrect(false);
    setScore(0);
    setCompleted(false);
    setShowRetry(false);
    setWrongLetterIndices([]);
    setAttempt(1);
  };

  if (words.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <PenLine className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет слов для упражнения</p>
      </div>
    );
  }

  if (completed) {
    const percentage = Math.round((score / words.length) * 100);
    const emoji = percentage >= 80 ? "✨" : percentage >= 50 ? "📝" : "💪";
    
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <div className="relative inline-block mb-6">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg shadow-rose-500/30">
            <PenLine className="w-12 h-12 text-white" />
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
        
        <h3 className="text-2xl font-bold mb-2 text-pink-600 dark:text-pink-400">
          Упражнение завершено!
        </h3>
        
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-pink-50 dark:bg-pink-950/30 rounded-full mb-6">
          <span className="text-3xl font-bold text-pink-600">{score}</span>
          <span className="text-muted-foreground">из</span>
          <span className="text-3xl font-bold">{words.length}</span>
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

  const renderWord = () => {
    const word = currentWord.word;
    let inputIdx = 0;

    // Build word groups. Each group is a single word (or its chunks if the word is too long).
    // This keeps word boundaries visually distinct so users can see where one word ends
    // and the next begins in multi-word phrases.
    const wordGroups: Array<Array<{ start: number; end: number }>> = [];
    const segments = word.split(" ");
    let cursor = 0;

    segments.forEach((seg, sIdx) => {
      if (seg.length === 0) {
        cursor += 1;
        return;
      }

      const group: Array<{ start: number; end: number }> = [];
      if (seg.length > 9) {
        const mid = Math.ceil(seg.length / 2);
        group.push({ start: cursor, end: cursor + mid });
        group.push({ start: cursor + mid, end: cursor + seg.length });
      } else {
        group.push({ start: cursor, end: cursor + seg.length });
      }
      wordGroups.push(group);

      cursor += seg.length;
      if (sIdx < segments.length - 1) cursor += 1; // skip space
    });

    const renderTile = (letter: string, idx: number) => {
      const isHidden = hiddenIndices.includes(idx);

      if (isHidden) {
        const currentInputIdx = inputIdx;
        inputIdx++;

        const userLetter = letterInputs[currentInputIdx] || "";
        const isLetterCorrect = showResult && userLetter.toLowerCase() === letter.toLowerCase();
        const isLetterWrong = showResult && userLetter.toLowerCase() !== letter.toLowerCase();
        const isRetryHighlighted = showRetry && wrongLetterIndices.includes(currentInputIdx);

        return (
          <motion.div
            key={idx}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: idx * 0.05 }}
          >
            <Input
              ref={(el) => { inputRefs.current[currentInputIdx] = el; }}
              value={userLetter}
              onChange={(e) => handleInputChange(currentInputIdx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(currentInputIdx, e)}
              className={`w-9 h-12 sm:w-14 sm:h-16 text-center text-xl sm:text-2xl font-bold leading-none border-2 rounded-xl transition-all shadow-sm ${
                isLetterCorrect
                  ? "border-green-500 bg-green-500/10 text-green-700 dark:text-green-400 shadow-green-500/20 shadow-lg"
                  : isLetterWrong
                    ? "border-red-500 bg-red-500/10 text-red-700 dark:text-red-400 shadow-red-500/20 shadow-lg"
                    : isRetryHighlighted
                      ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400 shadow-amber-500/20 shadow-lg animate-pulse"
                      : "border-pink-400 dark:border-pink-500 bg-white dark:bg-slate-950 text-foreground focus:border-pink-600 focus:ring-2 focus:ring-pink-500/30"
              }`}
              maxLength={1}
              disabled={showResult}
            />
          </motion.div>
        );
      }

      return (
        <motion.span
          key={idx}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: idx * 0.05 }}
          className="w-9 h-12 sm:w-14 sm:h-16 flex items-center justify-center text-xl sm:text-2xl font-bold leading-none text-foreground bg-white dark:bg-slate-800 rounded-xl shadow-sm border-2 border-slate-300 dark:border-slate-600 overflow-visible"
        >
          {letter}
        </motion.span>
      );
    };

    return (
      <div className="flex flex-wrap justify-center items-center gap-x-5 sm:gap-x-8 gap-y-3">
        {wordGroups.map((group, groupIdx) => (
          <div
            key={groupIdx}
            className="flex flex-nowrap items-center gap-2 rounded-2xl px-2 py-1 bg-white/60 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-700/40"
          >
            {group.map((chunk, ci) => (
              <div key={ci} className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
                {word.slice(chunk.start, chunk.end).split("").map((letter, i) => renderTile(letter, chunk.start + i))}
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 text-foreground">
      {/* Progress header */}
      <div className="space-y-3">
        <div className="flex justify-between items-center text-sm">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-pink-500/10 text-pink-600 rounded-full font-medium">
              {currentIndex + 1} / {words.length}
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
          key={currentIndex}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="space-y-8"
        >
          {/* Translation hint */}
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-2">Слово означает:</p>
            <div className="inline-block px-6 py-3 bg-pink-50 dark:bg-pink-950/30 rounded-2xl">
              <p className="text-2xl font-bold text-pink-600 dark:text-pink-400">
                {currentWord.translation}
              </p>
            </div>
          </div>

          {/* Letters */}
          <div className="p-3 sm:p-8 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 rounded-2xl shadow-lg">
            {renderWord()}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Retry feedback */}
      <AnimatePresence>
        {showRetry && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex items-center justify-center gap-3 p-5 rounded-2xl bg-gradient-to-r from-amber-500/15 to-orange-500/15 border border-amber-500/30"
          >
            <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center">
              <RefreshCw className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg text-amber-600">Почти! Попробуй ещё раз</span>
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
            className={`flex items-center justify-center gap-3 p-5 rounded-2xl ${
              isCorrect 
                ? "bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/30" 
                : "bg-gradient-to-r from-red-500/20 to-rose-500/20 border border-red-500/30"
            }`}
          >
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isCorrect ? "bg-green-500" : "bg-red-500"}`}>
              {isCorrect ? (
                <CheckCircle2 className="w-6 h-6 text-white" />
              ) : (
                <XCircle className="w-6 h-6 text-white" />
              )}
            </div>
            <div>
              <span className={`font-bold text-lg ${isCorrect ? "text-green-600" : "text-red-600"}`}>
                {isCorrect ? "Правильно!" : "Неверно"}
              </span>
              <p className="text-sm text-muted-foreground">
                Слово: <span className="font-bold text-foreground">{currentWord.word}</span>
              </p>
            </div>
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
            disabled={letterInputs.some(l => !l)}
            size="lg"
            variant="ghost"
            className="px-8 bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 shadow-lg shadow-pink-500/25 text-white hover:text-white"
          >
            Проверить
          </Button>
        ) : null}
      </div>
    </div>
  );
}
