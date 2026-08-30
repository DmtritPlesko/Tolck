import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, X, Shuffle, Trophy, Sparkles, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { wordArraysMatch } from "@/lib/textUtils";

interface WordOrderExerciseProps {
  settings: {
    sentences: Array<{
      correctOrder?: string[];
      words?: string[];  // Alternative format from AI
      translation?: string;
      distractors?: string[];
    }>;
    includeDistractors?: boolean;
    direction?: "target" | "native";
  };
  onComplete?: (score: number, total: number) => void;
}

// Helper to get correct order from sentence (supports both formats)
const getCorrectOrder = (sentence: { correctOrder?: string[]; words?: string[] }): string[] => {
  if (Array.isArray(sentence.correctOrder)) {
    return sentence.correctOrder;
  }
  if (Array.isArray(sentence.words)) {
    return sentence.words;
  }
  // If it's a string (sentence), split it into words
  if (typeof sentence.correctOrder === 'string') {
    return (sentence.correctOrder as string).split(/\s+/);
  }
  if (typeof sentence.words === 'string') {
    return (sentence.words as string).split(/\s+/);
  }
  return [];
};

export function WordOrderExercise({ settings, onComplete }: WordOrderExerciseProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [availableWords, setAvailableWords] = useState<string[]>([]);
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  
  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete, onInteraction } = useExerciseSounds();

  const sentences = settings?.sentences || [];
  const currentSentence = sentences[currentIndex];
  const currentCorrectOrder = currentSentence ? getCorrectOrder(currentSentence) : [];
  const progress = ((currentIndex + (showResult ? 1 : 0)) / sentences.length) * 100;

  useEffect(() => {
    if (currentSentence && currentCorrectOrder.length > 0) {
      initializeSentence();
    }
  }, [currentIndex, currentSentence]);

  const initializeSentence = () => {
    const base = [...currentCorrectOrder];
    if (settings?.includeDistractors && Array.isArray(currentSentence?.distractors)) {
      base.push(...currentSentence.distractors.filter(Boolean));
    }
    const shuffled = base.sort(() => Math.random() - 0.5);
    setAvailableWords(shuffled);
    setSelectedWords([]);
    setShowResult(false);
  };

  const selectWord = (word: string, index: number) => {
    onInteraction();
    const newAvailable = [...availableWords];
    newAvailable.splice(index, 1);
    setAvailableWords(newAvailable);
    setSelectedWords([...selectedWords, word]);
  };

  const deselectWord = (word: string, index: number) => {
    onInteraction();
    const newSelected = [...selectedWords];
    newSelected.splice(index, 1);
    setSelectedWords(newSelected);
    setAvailableWords([...availableWords, word]);
  };

  const checkAnswer = () => {
    // Use normalized comparison - case-insensitive, punctuation-tolerant
    const isAnswerCorrect = wordArraysMatch(selectedWords, currentCorrectOrder);
    setIsCorrect(isAnswerCorrect);
    setShowResult(true);
    if (isAnswerCorrect) {
      setScore(score + 1);
      onCorrectAnswer();
    } else {
      onWrongAnswer();
    }
  };

  const nextSentence = () => {
    if (currentIndex < sentences.length - 1) {
      setCurrentIndex(currentIndex + 1);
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
      initializeSentence();
      setIsCorrect(false);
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
  };

  const clearSelection = () => {
    setAvailableWords([...availableWords, ...selectedWords]);
    setSelectedWords([]);
  };

  const shuffleAvailable = () => {
    setAvailableWords([...availableWords].sort(() => Math.random() - 0.5));
  };

  if (sentences.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <MessageSquare className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет предложений для упражнения</p>
      </div>
    );
  }

  if (completed) {
    const percentage = Math.round((score / sentences.length) * 100);
    const emoji = percentage >= 80 ? "📝" : percentage >= 50 ? "👍" : "💪";
    
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <div className="relative inline-block mb-6">
          <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <MessageSquare className="w-12 h-12 text-white" />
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
        
        <h3 className="text-2xl font-bold mb-2 text-cyan-600 dark:text-cyan-400">
          Упражнение завершено!
        </h3>
        
        <div className="inline-flex items-center gap-2 px-6 py-3 bg-cyan-50 dark:bg-cyan-950/30 rounded-full mb-6">
          <span className="text-3xl font-bold text-cyan-600">{score}</span>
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
            <span className="px-3 py-1 bg-cyan-500/10 text-cyan-600 rounded-full font-medium">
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

      {/* Translation hint */}
      {currentSentence.translation && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center p-5 bg-gradient-to-r from-cyan-50 to-blue-50 dark:from-cyan-950/50 dark:to-blue-950/50 rounded-2xl border shadow"
        >
          <p className="text-sm text-muted-foreground mb-1">Составьте предложение:</p>
          <p className="text-lg font-medium">{currentSentence.translation}</p>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="space-y-4"
        >
          {/* Selected words area */}
          <div className={`relative min-h-[100px] p-5 rounded-2xl border-2 transition-all ${
            selectedWords.length > 0 
              ? showResult
                ? isCorrect
                  ? "border-green-500 bg-gradient-to-br from-green-500/5 to-emerald-500/5"
                  : "border-red-500 bg-gradient-to-br from-red-500/5 to-rose-500/5"
                : "border-primary/50 bg-gradient-to-br from-primary/5 to-purple-500/5"
              : "border-dashed border-border bg-muted/30"
          }`}>
            {selectedWords.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                <MessageSquare className="w-5 h-5 mr-2 opacity-50" />
                Нажмите на слова, чтобы составить предложение
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedWords.map((word, idx) => {
                  const isWordCorrect = showResult && currentCorrectOrder[idx] === word;
                  const isWordWrong = showResult && currentCorrectOrder[idx] !== word;
                  
                  return (
                    <motion.button
                      key={`selected-${idx}-${word}`}
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      whileHover={{ scale: showResult ? 1 : 1.05 }}
                      whileTap={{ scale: showResult ? 1 : 0.95 }}
                      onClick={() => !showResult && deselectWord(word, idx)}
                      className={`px-5 py-3 rounded-xl font-medium text-lg transition-all shadow-lg ${
                        showResult
                          ? isWordCorrect
                            ? "bg-green-500 text-white shadow-green-500/30 border-2 border-green-400"
                            : "bg-red-500 text-white shadow-red-500/30 border-2 border-red-400"
                          : "bg-primary text-white shadow-primary/30 hover:shadow-xl border-2 border-primary"
                      }`}
                      disabled={showResult}
                    >
                      {word}
                    </motion.button>
                  );
                })}
                
                {!showResult && selectedWords.length > 0 && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={clearSelection}
                    className="px-3 py-3 rounded-xl bg-muted hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </motion.button>
                )}
              </div>
            )}
          </div>

          {/* Available words */}
          <div className="flex flex-wrap gap-2 justify-center p-4 bg-card rounded-xl border">
            {availableWords.map((word, idx) => (
              <motion.button
                key={`available-${idx}-${word}`}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => selectWord(word, idx)}
                className="px-5 py-3 bg-muted border border-border rounded-xl font-medium text-lg text-foreground hover:shadow-lg hover:bg-muted/80 transition-all"
                disabled={showResult}
              >
                {word}
              </motion.button>
            ))}
            
            {!showResult && availableWords.length > 1 && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={shuffleAvailable}
                className="px-3 py-3 rounded-xl bg-muted/50 hover:bg-muted text-muted-foreground transition-colors"
                title="Перемешать"
              >
                <Shuffle className="w-5 h-5" />
              </motion.button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Result feedback */}
      <AnimatePresence>
        {showResult && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`p-5 rounded-2xl ${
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
              <div>
                <span className="font-bold text-lg">{isCorrect ? "Отлично!" : "Неверный порядок"}</span>
                {!isCorrect && (
                  <p className="text-sm text-muted-foreground">
                    Правильно: <span className="font-medium text-foreground">{currentCorrectOrder.join(" ")}</span>
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action button */}
      <div className="flex justify-center sticky bottom-0 pt-4 pb-2 bg-gradient-to-t from-background via-background to-transparent -mx-6 px-6">
        {!showResult && (
          <Button
            onClick={checkAnswer}
            disabled={selectedWords.length < currentCorrectOrder.length}
            size="lg"
            variant="ghost"
            className="px-8 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 shadow-lg shadow-blue-500/25 text-white hover:text-white"
          >
            Проверить
          </Button>
        )}
      </div>
    </div>
  );
}
