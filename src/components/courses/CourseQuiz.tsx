import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gamepad2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { QuizCard } from "@/components/quiz/QuizCard";
import { QuizProgress } from "@/components/quiz/QuizProgress";
import { QuizResult } from "@/components/quiz/QuizResult";
import { useAchievements } from "@/hooks/useAchievements";
import { streakService } from "@/services/streakService";
import heroesGroup from "@/assets/characters/heroes-group.webp";
import { xpReward, calculateLevel } from "@/lib/xpSystem";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription?: string;
}

interface QuizQuestion {
  word: Word;
  options: string[];
  correctAnswer: string;
}

interface CourseQuizProps {
  courseId: string;
  courseTitle: string;
  wordCount: number;
  targetLanguage?: string;
  selectedWordIds?: string[];
  maxRounds?: number;
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  autoOpen?: boolean;
}

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const CourseQuiz = ({ courseId, courseTitle, wordCount, targetLanguage, selectedWordIds, maxRounds, renderTrigger, autoOpen }: CourseQuizProps) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { checkAndAwardAchievements } = useAchievements();
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [heroReaction, setHeroReaction] = useState<"neutral" | "happy" | "sad">("neutral");

  useEffect(() => {
    if (autoOpen) startQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);



  const startQuiz = async () => {
    setIsOpen(true);
    setIsLoading(true);

    try {
      const { data: words, error } = await supabase
        .from("words")
        .select("id, word, translation, transcription")
        .eq("module_id", courseId);

      if (error) throw error;
      const availableWords = selectedWordIds?.length
        ? words.filter((word) => selectedWordIds.includes(word.id))
        : words;

      if (!availableWords || availableWords.length < 4) {
        throw new Error("Недостаточно слов для викторины (минимум 4)");
      }

      const shuffledWords = shuffleArray(availableWords);
      const quizWords = shuffledWords.slice(0, Math.min(maxRounds || 10, shuffledWords.length));

      const quizQuestions: QuizQuestion[] = quizWords.map((word) => {
        const wrongAnswers = shuffleArray(
          availableWords.filter((w) => w.id !== word.id)
        )
          .slice(0, 3)
          .map((w) => w.translation);

        const options = shuffleArray([...wrongAnswers, word.translation]);

        return {
          word,
          options,
          correctAnswer: word.translation,
        };
      });

      setQuestions(quizQuestions);
      setCurrentIndex(0);
      setScore(0);
      setStreak(0);
      setIsFinished(false);
      setSelectedAnswer(null);
      setIsAnswered(false);
      setHeroReaction("neutral");
    } catch (error) {
      console.error("Error starting quiz:", error);
      toast({
        title: "Ошибка",
        description: error instanceof Error ? error.message : "Не удалось начать викторину",
        variant: "destructive",
      });
      setIsOpen(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = useCallback(async (answer: string) => {
    if (isAnswered) return;

    setSelectedAnswer(answer);
    setIsAnswered(true);

    const currentQuestion = questions[currentIndex];
    const isCorrect = answer === currentQuestion.correctAnswer;

    if (isCorrect) {
      setScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
      setHeroReaction("happy");

      if (user) {
        await supabase.from("user_answers").insert({
          user_id: user.id,
          word_id: currentQuestion.word.id,
          exercise_type: "quiz",
          is_correct: true,
          user_answer: answer,
        });

        const { data: existingMastery } = await supabase
          .from("word_mastery")
          .select("*")
          .eq("user_id", user.id)
          .eq("word_id", currentQuestion.word.id)
          .maybeSingle();

        if (existingMastery) {
          await supabase
            .from("word_mastery")
            .update({
              correct_count: existingMastery.correct_count + 1,
              streak: existingMastery.streak + 1,
              mastery_level: Math.min(existingMastery.mastery_level + 1, 5),
              last_reviewed_at: new Date().toISOString(),
            })
            .eq("id", existingMastery.id);
        } else {
          await supabase.from("word_mastery").insert({
            user_id: user.id,
            word_id: currentQuestion.word.id,
            correct_count: 1,
            streak: 1,
            mastery_level: 1,
            last_reviewed_at: new Date().toISOString(),
          });
        }
      }
    } else {
      setStreak(0);
      setHeroReaction("sad");

      if (user) {
        await supabase.from("user_answers").insert({
          user_id: user.id,
          word_id: currentQuestion.word.id,
          exercise_type: "quiz",
          is_correct: false,
          user_answer: answer,
        });

        const { data: existingMastery } = await supabase
          .from("word_mastery")
          .select("*")
          .eq("user_id", user.id)
          .eq("word_id", currentQuestion.word.id)
          .maybeSingle();

        if (existingMastery) {
          await supabase
            .from("word_mastery")
            .update({
              incorrect_count: existingMastery.incorrect_count + 1,
              streak: 0,
              last_reviewed_at: new Date().toISOString(),
            })
            .eq("id", existingMastery.id);
        } else {
          await supabase.from("word_mastery").insert({
            user_id: user.id,
            word_id: currentQuestion.word.id,
            incorrect_count: 1,
            streak: 0,
            mastery_level: 0,
            last_reviewed_at: new Date().toISOString(),
          });
        }
      }
    }

    setTimeout(() => {
      if (currentIndex < questions.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        setSelectedAnswer(null);
        setIsAnswered(false);
        setHeroReaction("neutral");
      } else {
        finishQuiz();
      }
    }, 1500);
  }, [isAnswered, currentIndex, questions, user]);

  const finishQuiz = async () => {
    setIsFinished(true);

    const xpEarned = xpReward("quiz", { correct: score });

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("xp, level")
        .eq("id", user.id)
        .single();

      if (profile) {
        const newXp = profile.xp + xpEarned;
        const newLevel = calculateLevel(newXp);

        await supabase
          .from("profiles")
          .update({
            xp: newXp,
            level: newLevel,
          })
          .eq("id", user.id);
      }

      // Use streakService to properly track activity and update streak
      await streakService.recordActivity(user.id, {
        exerciseType: "quiz",
        wordsCount: score,
        xpEarned: xpEarned,
      });

      // Check and award achievements
      await checkAndAwardAchievements(user.id);
    }

    toast({
      title: "Викторина завершена! 🎉",
      description: `Ты заработал ${xpEarned} XP!`,
    });
  };

  const restartQuiz = () => {
    startQuiz();
  };

  const closeDialog = () => {
    setIsOpen(false);
    setQuestions([]);
    setIsFinished(false);
  };

  const currentQuestion = questions[currentIndex];
  const xpEarned = xpReward("quiz", { correct: score });

  return (
    <>
      {renderTrigger ? (
        renderTrigger(startQuiz)
      ) : autoOpen ? null : (
        <Button
          onClick={(e) => {
            e.stopPropagation();
            startQuiz();
          }}
          disabled={wordCount < 4}
          size="sm"
          className="bg-primary hover:bg-primary/90 text-white gap-1"
        >
          <Gamepad2 className="w-4 h-4" />
          Викторина
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-primary border-white/20">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              🎯 Викторина: {courseTitle}
            </DialogTitle>
          </DialogHeader>

          <AnimatePresence mode="wait">
            {isLoading && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-12"
              >
                <motion.img 
                  src={heroesGroup} 
                  alt="Герои" 
                  className="h-32 mb-4 object-contain"
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
                <Loader2 className="w-8 h-8 animate-spin text-white mb-2" />
                <p className="text-white/80">Готовлю вопросы...</p>
              </motion.div>
            )}

            {!isLoading && !isFinished && currentQuestion && (
              <motion.div
                key="quiz"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <div className="flex justify-center mb-4">
                  <motion.img 
                    src={heroesGroup} 
                    alt="Герои" 
                    className="h-20 object-contain"
                    animate={{ 
                      scale: heroReaction === "happy" ? [1, 1.1, 1] : heroReaction === "sad" ? [1, 0.95, 1] : 1,
                      y: heroReaction === "happy" ? [0, -10, 0] : 0
                    }}
                    transition={{ duration: 0.5 }}
                  />
                </div>

                {heroReaction !== "neutral" && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`text-center mb-4 text-lg font-bold ${heroReaction === "happy" ? "text-green" : "text-accent"}`}
                  >
                    {heroReaction === "happy" ? "🎉 Правильно!" : "😊 Попробуй ещё!"}
                  </motion.div>
                )}

                <QuizProgress
                  current={currentIndex + 1}
                  total={questions.length}
                  score={score}
                  streak={streak}
                />

                <QuizCard
                  word={currentQuestion.word.word}
                  transcription={currentQuestion.word.transcription}
                  options={currentQuestion.options}
                  selectedAnswer={selectedAnswer}
                  correctAnswer={currentQuestion.correctAnswer}
                  isAnswered={isAnswered}
                  onSelect={handleAnswer}
                  targetLanguage={targetLanguage}
                />
              </motion.div>
            )}

            {!isLoading && isFinished && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <QuizResult
                  score={score}
                  total={questions.length}
                  xpEarned={xpEarned}
                  onRestart={restartQuiz}
                  onGoHome={closeDialog}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
    </>
  );
};
