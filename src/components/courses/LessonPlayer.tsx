import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, ArrowLeft, ArrowRight, CheckCircle2, XCircle,
  Trophy, Star, Loader2, Volume2, BookOpen, Brain,
  PenTool, RotateCcw, Lightbulb
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { checkAndCompleteAssignments } from "@/services/assignmentCompletionService";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTTS } from "@/hooks/useTTS";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";
import { supabase } from "@/integrations/supabase/client";
import { streakService } from "@/services/streakService";
import { cn } from "@/lib/utils";
import { xpReward, calculateLevel } from "@/lib/xpSystem";
import { LessonCompletionAnimation } from "./LessonCompletionAnimation";
import heroesGroup from "@/assets/characters/heroes-group.webp";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription?: string | null;
  example_sentence?: string | null;
  example_translation?: string | null;
}

interface LessonProgress {
  completed: boolean;
  score: number;
}

interface LessonPlayerProps {
  lessonId: string;
  lessonTitle: string;
  courseId?: string;
  targetLanguage?: string;
  isOpen: boolean;
  onClose: () => void;
  onComplete?: (score: number) => void;
}

type ExerciseType = "intro" | "quiz" | "reverse-quiz" | "typing" | "complete";

interface Exercise {
  type: ExerciseType;
  word: Word;
  options?: string[];
  correctAnswer: string;
}

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export function LessonPlayer({
  lessonId,
  lessonTitle,
  courseId,
  targetLanguage = "unknown",
  isOpen,
  onClose,
  onComplete,
}: LessonPlayerProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { speak, showUnavailable, setShowUnavailable } = useTTS();

  const [isLoading, setIsLoading] = useState(true);
  const [words, setWords] = useState<Word[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [userInput, setUserInput] = useState("");
  const [isAnswered, setIsAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [heroReaction, setHeroReaction] = useState<"neutral" | "happy" | "sad">("neutral");

  useEffect(() => {
    if (isOpen && lessonId) {
      loadLesson();
    }
  }, [isOpen, lessonId]);

  const loadLesson = async () => {
    setIsLoading(true);
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setIsFinished(false);
    setSelectedAnswer(null);
    setUserInput("");
    setIsAnswered(false);
    setHeroReaction("neutral");

    try {
      // Fetch words for this lesson via the many-to-many junction so words
      // shared with sibling lessons still appear here.
      let lessonWords: Word[] = [];

      const { data: linkRows, error: linkErr } = await supabase
        .from("lesson_words")
        .select("word_id")
        .eq("lesson_id", lessonId);
      if (linkErr) throw linkErr;

      const linkedIds = (linkRows || []).map((r) => r.word_id);
      if (linkedIds.length > 0) {
        const { data: wordsFromLesson, error } = await supabase
          .from("words")
          .select("id, word, translation, transcription, example_sentence, example_translation")
          .in("id", linkedIds);
        if (error) throw error;
        lessonWords = wordsFromLesson || [];
      }

      // If no words in this lesson, try to fetch some from the course
      if (lessonWords.length === 0 && courseId) {
        // Get lesson info to parse words from description (fallback)
        const { data: lessonInfo } = await supabase
          .from("lessons")
          .select("description, module_id")
          .eq("id", lessonId)
          .single();

        const actualModuleId = courseId || lessonInfo?.module_id;
        
        if (actualModuleId) {
          // Try to match words from lesson description
          const description = lessonInfo?.description || "";
          const wordsInDescription = description.match(/Новые слова: ([^\n]+)/)?.[1];
          
          if (wordsInDescription) {
            const wordList = wordsInDescription.split(",").map((w: string) => w.trim().toLowerCase());
            
            const { data: matchedWords } = await supabase
              .from("words")
              .select("id, word, translation, transcription, example_sentence, example_translation")
              .eq("module_id", actualModuleId);

            if (matchedWords) {
              // Filter words that match the ones in description
              lessonWords = matchedWords.filter((w) =>
                wordList.some((desc: string) => desc.includes(w.word.toLowerCase()))
              );
              // Use ephemerally — we don't create lesson_words links here.
            }
          }

          // If still no words, get first N unassigned words from module
          if (lessonWords.length === 0) {
            const { data: unassignedWords } = await supabase
              .from("words")
              .select("id, word, translation, transcription, example_sentence, example_translation")
              .eq("module_id", actualModuleId)
              .is("lesson_id", null)
              .limit(5);

            if (unassignedWords && unassignedWords.length >= 4) {
              lessonWords = unassignedWords;
              // Link them into this lesson via the junction (m2m safe: won't
              // steal them from another lesson because they were unassigned).
              await supabase
                .from("lesson_words")
                .upsert(
                  lessonWords.map((w) => ({ lesson_id: lessonId, word_id: w.id })),
                  { onConflict: "lesson_id,word_id", ignoreDuplicates: true },
                );
            }
          }
        }
      }


      if (lessonWords.length === 0) {
        setWords([]);
        setExercises([]);
        setIsLoading(false);
        return;
      }

      setWords(lessonWords);

      // Generate exercises following pedagogical progression:
      // 1. Intro (show word + translation)
      // 2. Quiz (word -> translation choice)
      // 3. Reverse Quiz (translation -> word choice)
      // 4. Typing exercise
      const generatedExercises: Exercise[] = [];

      // Shuffle words for variety
      const shuffledWords = shuffleArray(lessonWords);

      for (const word of shuffledWords) {
        // 1. Intro exercise - just show the word
        generatedExercises.push({
          type: "intro",
          word,
          correctAnswer: word.translation,
        });

        // 2. Quiz - choose translation
        if (lessonWords.length >= 4) {
          const wrongOptions = shuffleArray(
            lessonWords.filter((w) => w.id !== word.id)
          ).slice(0, 3).map((w) => w.translation);

          generatedExercises.push({
            type: "quiz",
            word,
            options: shuffleArray([...wrongOptions, word.translation]),
            correctAnswer: word.translation,
          });
        }

        // 3. Reverse quiz - translation to word
        if (lessonWords.length >= 4) {
          const wrongOptions = shuffleArray(
            lessonWords.filter((w) => w.id !== word.id)
          ).slice(0, 3).map((w) => w.word);

          generatedExercises.push({
            type: "reverse-quiz",
            word,
            options: shuffleArray([...wrongOptions, word.word]),
            correctAnswer: word.word,
          });
        }

        // 4. Typing exercise
        generatedExercises.push({
          type: "typing",
          word,
          correctAnswer: word.word,
        });
      }

      setExercises(generatedExercises);
    } catch (error) {
      console.error("Error loading lesson:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить урок",
        variant: "destructive",
      });
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = useCallback(async (answer: string) => {
    if (isAnswered) return;

    const currentExercise = exercises[currentIndex];
    const correct = answer.toLowerCase().trim() === currentExercise.correctAnswer.toLowerCase().trim();

    setSelectedAnswer(answer);
    setIsAnswered(true);
    setIsCorrect(correct);

    if (correct) {
      setScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
      setHeroReaction("happy");
    } else {
      setStreak(0);
      setHeroReaction("sad");
    }

    // Record progress in DB (wrapped in try/catch to prevent crashes)
    if (user) {
      try {
        await supabase.from("user_answers").insert({
          user_id: user.id,
          word_id: currentExercise.word.id,
          exercise_type: currentExercise.type,
          is_correct: correct,
          user_answer: answer,
        });

        const { data: existing } = await supabase
          .from("word_mastery")
          .select("*")
          .eq("user_id", user.id)
          .eq("word_id", currentExercise.word.id)
          .maybeSingle();

        if (correct) {
          if (existing) {
            await supabase
              .from("word_mastery")
              .update({
                correct_count: existing.correct_count + 1,
                streak: existing.streak + 1,
                mastery_level: Math.min(existing.mastery_level + 1, 5),
                last_reviewed_at: new Date().toISOString(),
              })
              .eq("id", existing.id);
          } else {
            await supabase.from("word_mastery").insert({
              user_id: user.id,
              word_id: currentExercise.word.id,
              correct_count: 1,
              streak: 1,
              mastery_level: 1,
              last_reviewed_at: new Date().toISOString(),
            });
          }
        } else {
          if (existing) {
            await supabase
              .from("word_mastery")
              .update({
                incorrect_count: existing.incorrect_count + 1,
                streak: 0,
                last_reviewed_at: new Date().toISOString(),
              })
              .eq("id", existing.id);
          } else {
            await supabase.from("word_mastery").insert({
              user_id: user.id,
              word_id: currentExercise.word.id,
              incorrect_count: 1,
              streak: 0,
              mastery_level: 0,
              last_reviewed_at: new Date().toISOString(),
            });
          }
        }
      } catch (error) {
        console.error("Error recording answer:", error);
      }
    }
  }, [isAnswered, currentIndex, exercises, user]);

  const handleTypingSubmit = () => {
    if (!userInput.trim()) return;
    handleAnswer(userInput);
  };

  const nextExercise = () => {
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setUserInput("");
      setIsAnswered(false);
      setIsCorrect(false);
      setShowHint(false);
      setHeroReaction("neutral");
    } else {
      finishLesson();
    }
  };

  const handleIntroNext = () => {
    // For intro, just proceed without scoring
    nextExercise();
  };

  const finishLesson = async () => {
    setIsFinished(true);

    const totalQuestions = exercises.filter((e) => e.type !== "intro").length;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 100;
    const xpEarned = xpReward("lesson", { correct: score, streak });

    if (user) {
      try {
        // Record lesson progress
        const { data: existingProgress } = await supabase
          .from("lesson_progress")
          .select("*")
          .eq("user_id", user.id)
          .eq("lesson_id", lessonId)
          .maybeSingle();

        if (existingProgress) {
          if (percentage > (existingProgress.score || 0)) {
            await supabase
              .from("lesson_progress")
              .update({
                score: percentage,
                completed_at: new Date().toISOString(),
              })
              .eq("id", existingProgress.id);
          }
        } else {
          await supabase.from("lesson_progress").insert({
            user_id: user.id,
            lesson_id: lessonId,
            score: percentage,
            completed_at: new Date().toISOString(),
          });
        }

        // Update profile XP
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
            .update({ xp: newXp, level: newLevel })
            .eq("id", user.id);
        }

        // Record activity for streak
        await streakService.recordActivity(user.id, {
          exerciseType: "lesson",
          wordsCount: words.length,
          xpEarned,
        });

        // Auto-complete related assignments
        await checkAndCompleteAssignments(user.id, lessonId);
      } catch (error) {
        console.error("Error saving lesson progress:", error);
      }
    }

    toast({
      title: "Урок завершён! 🎉",
      description: `Результат: ${percentage}% | +${xpEarned} XP`,
    });

    onComplete?.(percentage);
  };

  const restartLesson = () => {
    loadLesson();
  };

  const handleClose = () => {
    onClose();
  };

  const currentExercise = exercises[currentIndex];
  const progressPercent = exercises.length > 0 ? ((currentIndex + 1) / exercises.length) * 100 : 0;
  const totalQuestions = exercises.filter((e) => e.type !== "intro").length;
  const xpEarned = score * 10 + Math.floor(streak / 3) * 5;

  const renderExercise = () => {
    if (!currentExercise) return null;

    switch (currentExercise.type) {
      case "intro":
        return (
          <div className="text-center space-y-6">
            <div className="bg-gradient-to-br from-primary/20 to-accent/20 rounded-3xl p-8">
              <motion.h2
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-4xl font-bold text-foreground mb-2"
              >
                {currentExercise.word.word}
              </motion.h2>
              {currentExercise.word.transcription && (
                <p className="text-lg text-muted-foreground mb-4">
                  [{currentExercise.word.transcription}]
                </p>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => speak(currentExercise.word.word, targetLanguage)}
                className="mb-4"
              >
                <Volume2 className="w-5 h-5 mr-2" />
                Прослушать
              </Button>
              <div className="border-t border-border/50 pt-4 mt-4">
                <p className="text-2xl font-medium text-foreground">
                  {currentExercise.word.translation}
                </p>
              </div>
              {currentExercise.word.example_sentence && (
                <div className="mt-4 text-sm text-muted-foreground">
                  <p className="italic">"{currentExercise.word.example_sentence}"</p>
                  {currentExercise.word.example_translation && (
                    <p>"{currentExercise.word.example_translation}"</p>
                  )}
                </div>
              )}
            </div>
            <Button
              onClick={handleIntroNext}
              size="lg"
              className="bg-primary text-white font-bold px-8"
            >
              Запомнил! <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </div>
        );

      case "quiz":
        return (
          <div className="space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 mb-2">
                <Brain className="w-5 h-5 text-primary" />
                <span className="text-sm text-muted-foreground">Выбери перевод</span>
              </div>
              <h2 className="text-3xl font-bold text-foreground">
                {currentExercise.word.word}
              </h2>
              {currentExercise.word.transcription && (
                <p className="text-muted-foreground">
                  [{currentExercise.word.transcription}]
                </p>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => speak(currentExercise.word.word, targetLanguage)}
                className="mt-2"
              >
                <Volume2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {currentExercise.options?.map((option, i) => {
                const isThisCorrect = option === currentExercise.correctAnswer;
                const isSelected = option === selectedAnswer;

                return (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    onClick={() => handleAnswer(option)}
                    disabled={isAnswered}
                    className={cn(
                      "p-4 rounded-2xl text-left transition-all border-2",
                      isAnswered
                        ? isThisCorrect
                          ? "bg-green/20 border-green"
                          : isSelected
                            ? "bg-destructive/20 border-destructive"
                            : "bg-muted/30 border-transparent"
                        : "bg-card border-border hover:border-primary hover:bg-primary/5"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="flex-1 font-medium">{option}</span>
                      {isAnswered && isThisCorrect && (
                        <CheckCircle2 className="w-6 h-6 text-green" />
                      )}
                      {isAnswered && isSelected && !isThisCorrect && (
                        <XCircle className="w-6 h-6 text-destructive" />
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        );

      case "reverse-quiz":
        return (
          <div className="space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 mb-2">
                <BookOpen className="w-5 h-5 text-accent" />
                <span className="text-sm text-muted-foreground">Выбери слово</span>
              </div>
              <h2 className="text-3xl font-bold text-foreground">
                {currentExercise.word.translation}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {currentExercise.options?.map((option, i) => {
                const isThisCorrect = option === currentExercise.correctAnswer;
                const isSelected = option === selectedAnswer;

                return (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    onClick={() => handleAnswer(option)}
                    disabled={isAnswered}
                    className={cn(
                      "p-4 rounded-2xl text-left transition-all border-2",
                      isAnswered
                        ? isThisCorrect
                          ? "bg-green/20 border-green"
                          : isSelected
                            ? "bg-destructive/20 border-destructive"
                            : "bg-muted/30 border-transparent"
                        : "bg-card border-border hover:border-accent hover:bg-accent/5"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="flex-1 font-medium">{option}</span>
                      {isAnswered && isThisCorrect && (
                        <CheckCircle2 className="w-6 h-6 text-green" />
                      )}
                      {isAnswered && isSelected && !isThisCorrect && (
                        <XCircle className="w-6 h-6 text-destructive" />
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        );

      case "typing":
        return (
          <div className="space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 mb-2">
                <PenTool className="w-5 h-5 text-secondary" />
                <span className="text-sm text-muted-foreground">Напиши слово</span>
              </div>
              <h2 className="text-3xl font-bold text-foreground">
                {currentExercise.word.translation}
              </h2>
            </div>

            <div className="space-y-4">
              <Input
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !isAnswered && handleTypingSubmit()}
                placeholder="Введите слово..."
                disabled={isAnswered}
                autoFocus
                className={cn(
                  "text-center text-xl py-6",
                  isAnswered && isCorrect && "border-green bg-green/10",
                  isAnswered && !isCorrect && "border-destructive bg-destructive/10"
                )}
              />

              {!isAnswered && (
                <div className="flex gap-2 justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowHint(!showHint)}
                  >
                    <Lightbulb className="w-4 h-4 mr-1" />
                    Подсказка
                  </Button>
                  <Button
                    onClick={handleTypingSubmit}
                    disabled={!userInput.trim()}
                    className="bg-primary text-white"
                  >
                    Проверить
                  </Button>
                </div>
              )}

              {showHint && !isAnswered && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center text-muted-foreground"
                >
                  Первая буква: <span className="font-bold text-primary">{currentExercise.correctAnswer[0]}</span>
                </motion.p>
              )}

              {isAnswered && !isCorrect && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center"
                >
                  <p className="text-muted-foreground">Правильный ответ:</p>
                  <p className="text-xl font-bold text-green">{currentExercise.correctAnswer}</p>
                </motion.div>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  // Show empty state if no words
  if (!isLoading && words.length === 0) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-8 space-y-4">
            <BookOpen className="w-16 h-16 text-muted-foreground mx-auto" />
            <h2 className="text-xl font-bold">Урок пуст</h2>
            <p className="text-muted-foreground">
              В этом уроке пока нет слов для изучения. Добавьте слова в курс или сгенерируйте мини-курс.
            </p>
            <Button onClick={handleClose}>Закрыть</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Show completion animation instead of dialog when finished
  if (isFinished) {
    return (
      <LessonCompletionAnimation
        lessonTitle={lessonTitle}
        score={score}
        totalQuestions={totalQuestions}
        xpEarned={xpEarned}
        isGuest={false}
        onRestart={restartLesson}
        onClose={handleClose}
      />
    );
  }

  return (
    <>
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0">
        {/* Progress bar at the very top */}
        <div className="relative z-20 w-full">
          <Progress value={progressPercent} className="h-2.5 rounded-none" />
        </div>

        {/* Header */}
        <div className="sticky top-0 z-10 bg-card border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg truncate flex-1">{lessonTitle}</h2>
            <Button variant="ghost" size="icon" onClick={handleClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex items-center justify-between mt-2 text-sm">
            <span className="text-muted-foreground">
              {currentIndex + 1} / {exercises.length}
            </span>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="bg-green/10 text-green border-green/30">
                ✓ {score}
              </Badge>
              {streak > 2 && (
                <Badge className="bg-secondary/20 text-secondary border-secondary/30">
                  🔥 {streak}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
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
                <Loader2 className="w-8 h-8 animate-spin text-primary mb-2" />
                <p className="text-muted-foreground">Готовлю урок...</p>
              </motion.div>
            )}

            {!isLoading && currentExercise && (
              <motion.div
                key={`exercise-${currentIndex}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                {/* Hero reaction */}
                <div className="flex justify-center mb-4">
                  <motion.img
                    src={heroesGroup}
                    alt="Герои"
                    className="h-16 object-contain"
                    animate={{
                      scale: heroReaction === "happy" ? [1, 1.1, 1] : heroReaction === "sad" ? [1, 0.95, 1] : 1,
                      y: heroReaction === "happy" ? [0, -5, 0] : 0,
                    }}
                    transition={{ duration: 0.4 }}
                  />
                </div>

                {heroReaction !== "neutral" && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={cn(
                      "text-center mb-4 text-lg font-bold",
                      heroReaction === "happy" ? "text-green" : "text-destructive"
                    )}
                  >
                    {heroReaction === "happy" ? "🎉 Правильно!" : "😊 Попробуй ещё!"}
                  </motion.div>
                )}

                {renderExercise()}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer - Continue button */}
        {!isLoading && isAnswered && currentExercise?.type !== "intro" && (
          <div className="sticky bottom-0 bg-card border-t p-4">
            <Button
              onClick={nextExercise}
              className={cn(
                "w-full py-6 text-lg font-bold text-white",
                isCorrect ? "bg-green hover:bg-green/90" : "bg-primary hover:bg-primary/90"
              )}
            >
              {currentIndex < exercises.length - 1 ? (
                <>
                  Продолжить <ArrowRight className="w-5 h-5 ml-2" />
                </>
              ) : (
                <>
                  Завершить <Trophy className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
    <TTSUnavailableDialog open={showUnavailable} onOpenChange={setShowUnavailable} />
    </>
  );
}
