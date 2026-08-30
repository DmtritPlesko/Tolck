import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Sparkles, Brain, BookOpen, PenTool, Loader2, 
  CheckCircle2, XCircle, ChevronRight, RotateCcw,
  Lightbulb
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { textsMatch } from "@/lib/textUtils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription?: string | null;
  example_sentence?: string | null;
  difficulty?: string | null;
}

interface QuizExercise {
  type: "quiz";
  question: string;
  correct_answer: string;
  options: string[];
  word: string;
}

interface FlashcardExercise {
  type: "flashcard";
  front: string;
  back: string;
  hint?: string;
  word: string;
}

interface FillBlankExercise {
  type: "fill-blank";
  sentence: string;
  answer: string;
  translation: string;
  word: string;
}

type Exercise = QuizExercise | FlashcardExercise | FillBlankExercise;

interface ExerciseGeneratorProps {
  words: Word[];
  courseTitle: string;
  courseId?: string;
  languageProfileId?: string | null;
  compact?: boolean;
  renderTrigger?: (onClick: () => void) => React.ReactNode;
}

export function ExerciseGenerator({ words, courseTitle, courseId, languageProfileId, compact = false, renderTrigger }: ExerciseGeneratorProps) {
  const { toast } = useToast();
  
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [exerciseType, setExerciseType] = useState<"quiz" | "flashcards" | "fill-blanks">("quiz");
  const [exerciseCount, setExerciseCount] = useState("5");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [score, setScore] = useState({ correct: 0, total: 0 });

  const generateExercises = async () => {
    if (words.length === 0) {
      toast({
        title: "Нет слов",
        description: "Добавьте слова в курс для генерации упражнений",
        variant: "destructive",
      });
      return;
    }

    // Block generation without language profile
    if (!languageProfileId) {
      toast({
        title: "Языковой профиль не найден",
        description: "Курс создан без подтверждённого языкового профиля. Генерация упражнений заблокирована.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setExercises([]);
    setCurrentIndex(0);
    setScore({ correct: 0, total: 0 });

    try {
      const { data, error } = await supabase.functions.invoke("generate-exercises", {
        body: {
          words: words.map(w => ({
            word: w.word,
            translation: w.translation,
            transcription: w.transcription,
            example_sentence: w.example_sentence,
            difficulty: w.difficulty,
          })),
          exerciseType,
          count: parseInt(exerciseCount),
          languageProfileId,
          moduleId: courseId,
        },
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setExercises(data.exercises || []);
      
      toast({
        title: "Упражнения готовы! 🎉",
        description: `Сгенерировано ${data.exercises?.length || 0} упражнений`,
      });
    } catch (error) {
      console.error("Error generating exercises:", error);
      toast({
        title: "Ошибка генерации",
        description: error instanceof Error ? error.message : "Попробуйте позже",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleQuizAnswer = (option: string) => {
    if (selectedOption) return;
    setSelectedOption(option);
    
    const exercise = exercises[currentIndex] as QuizExercise;
    // Use normalized comparison - case-insensitive, punctuation-tolerant
    const isCorrect = textsMatch(option, exercise.correct_answer);
    
    setScore(prev => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  const handleFillBlankSubmit = () => {
    if (showAnswer) return;
    setShowAnswer(true);
    
    const exercise = exercises[currentIndex] as FillBlankExercise;
    // Use normalized comparison - case-insensitive, punctuation-tolerant
    const isCorrect = textsMatch(userAnswer, exercise.answer);
    
    setScore(prev => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  const nextExercise = () => {
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setSelectedOption(null);
      setShowAnswer(false);
      setUserAnswer("");
    }
  };

  const resetExercises = () => {
    setExercises([]);
    setCurrentIndex(0);
    setSelectedOption(null);
    setShowAnswer(false);
    setUserAnswer("");
    setScore({ correct: 0, total: 0 });
  };

  const currentExercise = exercises[currentIndex];

  const handleOpen = () => {
    setIsOpen(true);
  };

  return (
    <>
      {renderTrigger ? (
        renderTrigger(handleOpen)
      ) : (
        <Button
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
          }}
          size={compact ? "sm" : "default"}
          className={compact 
            ? "bg-accent hover:bg-accent/90 text-white gap-1"
            : "bg-gradient-to-r from-primary to-accent text-white font-bold rounded-xl gap-2"
          }
        >
          <Sparkles className={compact ? "w-4 h-4" : "w-5 h-5"} />
          {compact ? "AI" : "AI Упражнения"}
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              AI-генерация упражнений
            </DialogTitle>
          </DialogHeader>

          {exercises.length === 0 ? (
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl p-6 text-center">
                <Brain className="w-12 h-12 text-primary mx-auto mb-3" />
                <h3 className="font-bold text-lg mb-1">
                  {courseTitle}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {words.length} слов доступно для упражнений
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Тип упражнения</label>
                  <Select value={exerciseType} onValueChange={(v: any) => setExerciseType(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="quiz">
                        <div className="flex items-center gap-2">
                          <Brain className="w-4 h-4" />
                          Тест (выбор ответа)
                        </div>
                      </SelectItem>
                      <SelectItem value="flashcards">
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-4 h-4" />
                          Карточки
                        </div>
                      </SelectItem>
                      <SelectItem value="fill-blanks">
                        <div className="flex items-center gap-2">
                          <PenTool className="w-4 h-4" />
                          Заполни пропуски
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Количество</label>
                  <Select value={exerciseCount} onValueChange={setExerciseCount}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[3, 5, 10, 15, 20].map(n => (
                        <SelectItem key={n} value={String(n)}>{n} упражнений</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button
                onClick={generateExercises}
                disabled={isGenerating || words.length === 0}
                className="w-full bg-primary text-white font-bold py-6 text-lg gap-2"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Генерирую...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    Сгенерировать упражнения
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              {/* Progress */}
              <div className="flex items-center justify-between mb-4">
                <Badge variant="outline">
                  {currentIndex + 1} / {exercises.length}
                </Badge>
                <Badge className="bg-green/20 text-green">
                  ✓ {score.correct} / {score.total}
                </Badge>
              </div>

              {/* Exercise */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentIndex}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex-1"
                >
                  {currentExercise?.type === "quiz" && (
                    <div className="space-y-4">
                      <div className="bg-muted/50 rounded-2xl p-6">
                        <p className="text-lg font-medium">{(currentExercise as QuizExercise).question}</p>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        {(currentExercise as QuizExercise).options.map((option, i) => {
                          const isCorrect = option === (currentExercise as QuizExercise).correct_answer;
                          const isSelected = option === selectedOption;
                          
                          return (
                            <button
                              key={i}
                              onClick={() => handleQuizAnswer(option)}
                              disabled={!!selectedOption}
                              className={`p-4 rounded-xl text-left transition-all ${
                                selectedOption
                                  ? isCorrect
                                    ? "bg-green/20 border-2 border-green"
                                    : isSelected
                                      ? "bg-destructive/20 border-2 border-destructive"
                                      : "bg-muted/30"
                                  : "bg-card border hover:bg-muted/50"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-bold">
                                  {String.fromCharCode(65 + i)}
                                </span>
                                <span className="flex-1">{option}</span>
                                {selectedOption && isCorrect && (
                                  <CheckCircle2 className="w-5 h-5 text-green" />
                                )}
                                {selectedOption && isSelected && !isCorrect && (
                                  <XCircle className="w-5 h-5 text-destructive" />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {currentExercise?.type === "flashcard" && (
                    <div 
                      className="cursor-pointer perspective-1000"
                      onClick={() => setShowAnswer(!showAnswer)}
                      style={{ perspective: "1000px" }}
                    >
                      <motion.div
                        className="relative w-full min-h-[200px]"
                        animate={{ rotateY: showAnswer ? 180 : 0 }}
                        transition={{ duration: 0.4 }}
                        style={{ transformStyle: "preserve-3d" }}
                      >
                        {/* Front side */}
                        <div 
                          className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 rounded-2xl p-8 flex flex-col items-center justify-center"
                          style={{ backfaceVisibility: "hidden" }}
                        >
                          <p className="text-3xl font-bold mb-2">
                            {(currentExercise as FlashcardExercise).front}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Нажмите, чтобы перевернуть
                          </p>
                        </div>
                        
                        {/* Back side */}
                        <div 
                          className="absolute inset-0 bg-gradient-to-br from-accent/10 to-primary/10 rounded-2xl p-8 flex flex-col items-center justify-center"
                          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                        >
                          <p className="text-3xl font-bold mb-2">
                            {(currentExercise as FlashcardExercise).back}
                          </p>
                          {(currentExercise as FlashcardExercise).hint && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1 justify-center">
                              <Lightbulb className="w-4 h-4" />
                              {(currentExercise as FlashcardExercise).hint}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    </div>
                  )}

                  {currentExercise?.type === "fill-blank" && (
                    <div className="space-y-4">
                      <div className="bg-muted/50 rounded-2xl p-6">
                        <p className="text-lg font-medium mb-2">
                          {(currentExercise as FillBlankExercise).sentence}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {(currentExercise as FillBlankExercise).translation}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <Input
                          value={userAnswer}
                          onChange={(e) => setUserAnswer(e.target.value)}
                          placeholder="Введите ответ..."
                          disabled={showAnswer}
                          onKeyDown={(e) => e.key === "Enter" && handleFillBlankSubmit()}
                          className={showAnswer 
                            ? userAnswer.toLowerCase().trim() === (currentExercise as FillBlankExercise).answer.toLowerCase().trim()
                              ? "border-green bg-green/10"
                              : "border-destructive bg-destructive/10"
                            : ""
                          }
                        />
                        <Button
                          onClick={handleFillBlankSubmit}
                          disabled={showAnswer || !userAnswer.trim()}
                        >
                          Проверить
                        </Button>
                      </div>

                      {showAnswer && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-center gap-2 text-sm"
                        >
                          <span className="text-muted-foreground">Правильный ответ:</span>
                          <Badge className="bg-green/20 text-green">
                            {(currentExercise as FillBlankExercise).answer}
                          </Badge>
                        </motion.div>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Navigation */}
              <div className="flex gap-3 pt-4 mt-auto">
                <Button variant="outline" onClick={resetExercises} className="gap-2">
                  <RotateCcw className="w-4 h-4" />
                  Сначала
                </Button>
                
                {currentIndex < exercises.length - 1 ? (
                  <Button 
                    onClick={nextExercise}
                    disabled={
                      (currentExercise?.type === "quiz" && !selectedOption) ||
                      (currentExercise?.type === "fill-blank" && !showAnswer)
                    }
                    className="flex-1 bg-primary text-white font-bold gap-2"
                  >
                    Далее
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button
                    onClick={() => setIsOpen(false)}
                    className="flex-1 bg-green text-white font-bold gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Завершить ({score.correct}/{score.total})
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
