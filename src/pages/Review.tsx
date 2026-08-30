import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw, Check, X, Volume2, Loader2, Brain, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { progressService, WordMastery } from "@/services/progressService";
import { xpReward } from "@/lib/xpSystem";
import { SwipeFlashcardDeck } from "@/components/flashcards/SwipeFlashcardDeck";
import { loadReviewWords, REVIEW_SESSION_SIZE } from "@/services/reviewWordsService";


interface ReviewWord {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  mastery: WordMastery | null;
}

const Review = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [dueWords, setDueWords] = useState<ReviewWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [showAnswer, setShowAnswer] = useState(false);
  const [sessionStats, setSessionStats] = useState({ correct: 0, incorrect: 0 });
  const [sessionComplete, setSessionComplete] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) loadDueWords();
  }, [user]);

  const loadDueWords = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const words = await loadReviewWords(user.id, REVIEW_SESSION_SIZE);
      setDueWords(words);
    } finally {
      setIsLoading(false);
    }
  };


  const handleAnswer = async (wordId: string, correct: boolean) => {
    if (!user) return;
    const word = dueWords.find((w) => w.id === wordId);
    if (!word) return;

    // Optimistic UI update first — never let a failed network call
    // corrupt session state or bubble up as an unhandled rejection
    // (which triggers the global "непредвиденная ошибка" toast and
    // leaves mastery unchanged, causing the same cards to reappear).
    setSessionStats((prev) => ({
      correct: prev.correct + (correct ? 1 : 0),
      incorrect: prev.incorrect + (correct ? 0 : 1),
    }));

    try {
      await progressService.recordAnswer({
        userId: user.id,
        wordId: word.id,
        isCorrect: correct,
        exerciseType: "srs_review",
      });
      await progressService.updateWordMastery(
        user.id,
        word.id,
        correct,
        word.mastery || undefined
      );
      await progressService.updateDailyGoal(user.id, {
        exercisesCompleted: 1,
        earnedXp: xpReward("srs_review", { correct }),
      });
    } catch (err) {
      console.error("Failed to record review answer", err);
    }
  };

  const currentWord = dueWords[currentIndex];
  const progressPercent = dueWords.length > 0 ? ((currentIndex + (sessionComplete ? 1 : 0)) / dueWords.length) * 100 : 0;
  const masteryLevel = currentWord?.mastery?.mastery_level || 0;

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-white" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-primary pb-20">
      {/* Header */}
      <header className="px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 rounded-full" onClick={() => navigate("/dashboard")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-lg font-bold text-white">Повторение слов</h1>
          <p className="text-xs text-white/70">{dueWords.length} слов к повторению</p>
        </div>
        <div className="flex items-center gap-1 bg-white/20 px-3 py-1.5 rounded-full">
          <Brain className="w-4 h-4 text-white" />
          <span className="text-sm font-bold text-white">{sessionStats.correct}/{dueWords.length}</span>
        </div>
      </header>

      {/* Progress bar */}
      <div className="px-4 mb-6">
        <Progress value={progressPercent} className="h-2 bg-white/20" />
      </div>

      {/* Main content */}
      <div className="px-4 max-w-lg mx-auto">
        {dueWords.length === 0 && !isLoading ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-card rounded-3xl p-8 text-center shadow-xl">
            <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Всё повторено! 🎉</h2>
            <p className="text-muted-foreground mb-6">У тебя нет слов для повторения прямо сейчас. Возвращайся позже!</p>
            <Button onClick={() => navigate("/dashboard")} className="rounded-full px-6">На главную</Button>
          </motion.div>
        ) : sessionComplete ? (
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-card rounded-3xl p-8 text-center shadow-xl">
            <div className="w-20 h-20 bg-secondary/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Zap className="w-10 h-10 text-secondary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-2">Сессия завершена!</h2>
            <div className="flex justify-center gap-6 my-6">
              <div className="text-center">
                <div className="text-3xl font-black text-primary">{sessionStats.correct}</div>
                <div className="text-sm text-muted-foreground">Верно</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-black text-destructive">{sessionStats.incorrect}</div>
                <div className="text-sm text-muted-foreground">Ошибок</div>
              </div>
            </div>
            <p className="text-muted-foreground mb-6">+{sessionStats.correct * 5 + sessionStats.incorrect} XP заработано</p>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => navigate("/dashboard")} className="rounded-full">На главную</Button>
              <Button onClick={() => { setCurrentIndex(0); setSessionStats({ correct: 0, incorrect: 0 }); setSessionComplete(false); setShowAnswer(false); loadDueWords(); }} className="rounded-full">Ещё раз</Button>
            </div>
          </motion.div>
        ) : currentWord ? (
          <div className="bg-card rounded-3xl p-4 sm:p-6 shadow-xl">
            <SwipeFlashcardDeck
              key={dueWords.length}
              cards={dueWords.map((w) => ({
                id: w.id,
                front: w.word,
                back: w.translation,
                transcription: w.transcription,
              }))}
              onSwipe={(card, direction) => {
                if (card.id) handleAnswer(card.id, direction === "right");
              }}
              onUndo={(_card, direction) => {
                setSessionStats((prev) => ({
                  correct: Math.max(0, prev.correct - (direction === "right" ? 1 : 0)),
                  incorrect: Math.max(0, prev.incorrect - (direction === "left" ? 1 : 0)),
                }));
              }}
              onComplete={() => setSessionComplete(true)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default Review;
