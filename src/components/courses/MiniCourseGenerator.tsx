import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AGE_GROUPS, normalizeAgeGroupCode } from "@/lib/ageGroups";
import { motion, AnimatePresence } from "framer-motion";
import { 
  BookOpen, 
  Sparkles, 
  Loader2, 
  GraduationCap, 
  Target, 
  Save,
  Play
} from "lucide-react";
import { MagicCourseBuildingLoader } from "./MagicCourseBuildingLoader";

interface Word {
  id?: string;
  word: string;
  translation: string;
  transcription?: string;
  example_sentence?: string;
  difficulty?: string;
}

interface MiniCourseGeneratorProps {
  courseId?: string;
  words: Word[];
  courseTitle: string;
  targetLanguage?: string;
  languageProfileId?: string | null;
  compact?: boolean;
  autoOpen?: boolean;
  defaultLevel?: string;
  /** Module's stored age group — prefills the audience select (still editable). */
  defaultAge?: string | null;
  onLessonsSaved?: () => void;
}

interface Activity {
  order: number;
  type: string;
  title: string;
  stage: 'language' | 'semi-communicative' | 'communicative';
  settings: Record<string, unknown>;
}

interface Lesson {
  lesson_number: number;
  title: string;
  goal: string;
  new_words: string[];
  review_words: string[];
  activities: Activity[];
}

interface MiniCourse {
  course_overview: {
    target_language: string;
    learner_level: string;
    total_words: number;
    lesson_count: number;
    main_focus: string;
  };
  lessons: Lesson[];
}

const stageColors: Record<string, string> = {
  language: "bg-blue-500/20 text-blue-700",
  "semi-communicative": "bg-amber-500/20 text-amber-700", 
  communicative: "bg-purple-500/20 text-purple-700"
};

const stageLabels: Record<string, string> = {
  language: "Языковой",
  "semi-communicative": "Условно-речевой",
  communicative: "Речевой"
};

const activityTypeIcons: Record<string, string> = {
  flashcards: "🃏",
  match_pairs: "🎴",
  match_arrows: "🔗",
  fill_blanks: "✏️",
  missing_letters: "🔤",
  sorting: "📂",
  quiz: "❓",
  word_order: "📝",
  translation: "🌐",
  blaster: "🚀",
  tictactoe: "⭕",
  plane: "✈️"
};

const activityTypeLabels: Record<string, string> = {
  flashcards: "Карточки",
  match_pairs: "Найди пару",
  match_arrows: "Соедини стрелками",
  fill_blanks: "Заполни пропуски",
  missing_letters: "Вставь буквы",
  sorting: "Сортировка",
  quiz: "Тест",
  word_order: "Составь предложение",
  translation: "Перевод",
  blaster: "Бластер",
  tictactoe: "Крестики-нолики",
  plane: "Самолёт"
};

export function MiniCourseGenerator({ 
  courseId,
  words, 
  courseTitle, 
  targetLanguage = "изучаемый язык",
  languageProfileId,
  compact = false,
  autoOpen = false,
  defaultLevel,
  defaultAge,
  onLessonsSaved
}: MiniCourseGeneratorProps) {
  const validLevels = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];
  const initialLevel = defaultLevel && validLevels.includes(defaultLevel.toUpperCase())
    ? defaultLevel.toUpperCase()
    : "A1";
  const initialAge = normalizeAgeGroupCode(defaultAge) ?? "adults";
  const [isOpen, setIsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [learnerLevel, setLearnerLevel] = useState<string>(initialLevel);
  const [learnerAge, setLearnerAge] = useState<string>(initialAge);
  const [lessonCount, setLessonCount] = useState(3);
  const [generatedCourse, setGeneratedCourse] = useState<MiniCourse | null>(null);
  const [activeLesson, setActiveLesson] = useState<number | null>(null);

  useEffect(() => {
    if (defaultLevel && validLevels.includes(defaultLevel.toUpperCase())) {
      setLearnerLevel(defaultLevel.toUpperCase());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultLevel]);

  // Inherit the module's audience whenever it changes (user can still override).
  useEffect(() => {
    const normalized = normalizeAgeGroupCode(defaultAge);
    if (normalized) setLearnerAge(normalized);
  }, [defaultAge]);

  useEffect(() => {
    if (autoOpen && words.length > 0) {
      setIsOpen(true);
    }
  }, [autoOpen, words.length]);

  const generateMiniCourse = async () => {
    if (words.length === 0) {
      toast.error("Нет слов для генерации курса");
      return;
    }

    // Block generation without language profile
    if (!languageProfileId) {
      toast.error("Курс создан без подтверждённого языкового профиля. Генерация мини-курса заблокирована.");
      return;
    }

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-mini-course", {
        body: {
          words: words.map(w => ({
            word: w.word,
            translation: w.translation,
            transcription: w.transcription,
            example_sentence: w.example_sentence,
            difficulty: w.difficulty
          })),
          targetLanguage,
          learnerLevel,
          learnerAge,
          lessonCount,
          focusSkill: "vocabulary",
          languageProfileId,
          moduleId: courseId,
        }
      });

      if (error) throw error;

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setGeneratedCourse(data);
      toast.success("Мини-курс успешно создан!");
    } catch (error) {
      console.error("Error generating mini-course:", error);
      toast.error("Ошибка при генерации курса");
    } finally {
      setIsGenerating(false);
    }
  };

  const saveLessons = async () => {
    if (!generatedCourse || !courseId) {
      toast.error("Нет курса для сохранения или не указан ID курса");
      return;
    }

    setIsSaving(true);
    try {
      // Persist the selected learner age on the module so it can be shown
      // (and edited) later — e.g. in the feed.
      await supabase.from("modules").update({ age_group: learnerAge } as never).eq("id", courseId);


      // Get current max order_index for lessons in this course
      // Get current max order_index for lessons in this module
      const { data: existingLessons } = await supabase
        .from("lessons")
        .select("order_index")
        .eq("module_id", courseId)
        .order("order_index", { ascending: false })
        .limit(1);

      const startIndex = existingLessons && existingLessons.length > 0 
        ? existingLessons[0].order_index + 1 
        : 0;

      // Create lessons from generated course and get their IDs
      const lessonsToInsert = generatedCourse.lessons.map((lesson, index) => ({
        module_id: courseId,
        title: lesson.title,
        order_index: startIndex + index,
      }));

      const { data: insertedLessons, error: lessonsError } = await supabase
        .from("lessons")
        .insert(lessonsToInsert)
        .select("id, order_index");

      if (lessonsError) throw lessonsError;

      // Now assign words to lessons and create lesson_blocks for activities
      if (insertedLessons && insertedLessons.length > 0) {
        // Create a map of lesson order_index to lesson ID
        const lessonIdMap = new Map<number, string>();
        for (const lesson of insertedLessons) {
          lessonIdMap.set(lesson.order_index, lesson.id);
        }

        // Get all words from the course to match them with generated lessons
        // Get all words from the module to match them with generated lessons
        const { data: courseWords } = await supabase
          .from("words")
          .select("id, word")
          .eq("module_id", courseId);

        // Collect all lesson blocks to insert
        const allBlocksToInsert: Array<{
          lesson_id: string;
          block_type: string;
          title: string;
          order_index: number;
          settings: Record<string, unknown>;
          game_type?: string;
        }> = [];

        if (courseWords && courseWords.length > 0) {
          // Normalize function to handle Unicode characters and diacritics
          const normalizeWord = (word: string): string => {
            return word
              .toLowerCase()
              .trim()
              .normalize("NFD") // Decompose accents
              .replace(/[\u0300-\u036f]/g, ""); // Remove diacritical marks
          };

          // Create maps of word text to word ID (both normalized and original lowercase)
          const wordIdMap = new Map<string, string>();
          const normalizedWordIdMap = new Map<string, string>();
          for (const w of courseWords) {
            const lowerWord = w.word.toLowerCase().trim();
            const normalizedWord = normalizeWord(w.word);
            wordIdMap.set(lowerWord, w.id);
            normalizedWordIdMap.set(normalizedWord, w.id);
          }

          // Assign words to lessons based on new_words array from AI
          const wordUpdates: { wordId: string; lessonId: string }[] = [];
          
          generatedCourse.lessons.forEach((lesson, index) => {
            const lessonId = lessonIdMap.get(startIndex + index);
            if (!lessonId) return;

            // Assign new_words to this lesson
            for (const wordText of lesson.new_words) {
              const lowerText = wordText.toLowerCase().trim();
              const normalizedText = normalizeWord(wordText);
              
              // Try exact match first, then normalized match
              let wordId = wordIdMap.get(lowerText);
              if (!wordId) {
                wordId = normalizedWordIdMap.get(normalizedText);
              }
              
              if (wordId) {
                wordUpdates.push({ wordId, lessonId });
              }
            }

            // Create lesson_blocks for activities
            if (lesson.activities && lesson.activities.length > 0) {
              lesson.activities.forEach((activity, actIndex) => {
                // Map activity type to block_type
                const isGame = ['blaster', 'match_pairs', 'tictactoe', 'plane'].includes(activity.type);
                const blockType = isGame ? 'game' : 'exercise';
                
                allBlocksToInsert.push({
                  lesson_id: lessonId,
                  block_type: blockType,
                  title: activity.title,
                  order_index: actIndex,
                  settings: activity.settings,
                  game_type: isGame ? activity.type : activity.type, // For exercises, game_type stores exercise type
                });
              });
            }
          });

          // Batch update words with their lesson_id.
          // IMPORTANT: a word has a single lesson_id column, so if the same
          // word appears in several lessons we must keep it bound to the FIRST
          // lesson it shows up in — otherwise the last update wins and every
          // earlier lesson silently loses that word.
          if (wordUpdates.length > 0) {
            const firstLessonByWord = new Map<string, string>();
            for (const { wordId, lessonId } of wordUpdates) {
              if (!firstLessonByWord.has(wordId)) {
                firstLessonByWord.set(wordId, lessonId);
              }
            }
            console.log(`Assigning ${firstLessonByWord.size} words to lessons`);

            const updatesByLesson = new Map<string, string[]>();
            for (const [wordId, lessonId] of firstLessonByWord) {
              if (!updatesByLesson.has(lessonId)) {
                updatesByLesson.set(lessonId, []);
              }
              updatesByLesson.get(lessonId)!.push(wordId);
            }

            const updatePromises = Array.from(updatesByLesson.entries()).map(
              ([lessonId, wordIds]) =>
                supabase
                  .from("words")
                  .update({ lesson_id: lessonId })
                  .in("id", wordIds)
            );

            await Promise.all(updatePromises);
          }
        }

        // Insert all lesson blocks (activities)
        if (allBlocksToInsert.length > 0) {
          const blocksForInsert = allBlocksToInsert.map(block => ({
            lesson_id: block.lesson_id,
            block_type: block.block_type,
            title: block.title,
            order_index: block.order_index,
            settings: JSON.parse(JSON.stringify(block.settings)),
            game_type: block.game_type,
          }));

          const { error: blocksError } = await supabase
            .from("lesson_blocks")
            .insert(blocksForInsert);
          
          if (blocksError) {
            console.error("Error inserting lesson blocks:", blocksError);
          }
        }

        const activitiesCount = allBlocksToInsert.length;
        const wordsCount = generatedCourse.lessons.reduce((acc, l) => acc + l.new_words.length, 0);
        
        toast.success(
          `Сохранено ${generatedCourse.lessons.length} уроков с ${activitiesCount} упражнениями и ${wordsCount} словами!`
        );
      }

      onLessonsSaved?.();
      setIsOpen(false);
      resetCourse();
    } catch (error) {
      console.error("Error saving lessons:", error);
      toast.error("Ошибка при сохранении уроков");
    } finally {
      setIsSaving(false);
    }
  };

  const resetCourse = () => {
    setGeneratedCourse(null);
    setActiveLesson(null);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          size={compact ? "sm" : "default"}
          className={cn(
            "gap-2 text-white shadow-md hover:shadow-lg transition-all",
            "bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700",
            compact && "h-9 px-3"
          )}
        >
          <Sparkles className="w-4 h-4" />
          <span className={compact ? "hidden xs:inline" : ""}>Сгенерировать мини-курс</span>
          <span className={compact ? "xs:hidden" : "hidden"}>Мини-курс</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-violet-600" />
            Генератор мини-курса
            {generatedCourse && (
              <Badge variant="outline" className="ml-2">
                {generatedCourse.lessons.length} уроков
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 relative">
          <AnimatePresence mode="wait">
            {isGenerating ? (
              <motion.div
                key="building"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="relative min-h-[420px]"
              >
                <MagicCourseBuildingLoader lessonCount={lessonCount} />
              </motion.div>
            ) : !generatedCourse ? (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div className="bg-muted/50 rounded-lg p-4">
                  <h3 className="font-medium mb-2 flex items-center gap-2">
                    <BookOpen className="w-4 h-4" />
                    Исходные данные
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Курс: <span className="font-medium text-foreground">{courseTitle}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Слов для изучения: <span className="font-medium text-foreground">{words.length}</span>
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Уровень ученика</Label>
                    <Select value={learnerLevel} onValueChange={setLearnerLevel}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A0">A0 — С полного нуля</SelectItem>
                        <SelectItem value="A1">A1 — Начинающий</SelectItem>
                        <SelectItem value="A2">A2 — Элементарный</SelectItem>
                        <SelectItem value="B1">B1 — Средний</SelectItem>
                        <SelectItem value="B2">B2 — Выше среднего</SelectItem>
                        <SelectItem value="C1">C1 — Продвинутый</SelectItem>
                        <SelectItem value="C2">C2 — Владение в совершенстве</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Возраст ученика</Label>
                    <Select value={learnerAge} onValueChange={setLearnerAge}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {AGE_GROUPS.map((a) => (
                          <SelectItem key={a.code} value={a.code}>{a.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Влияет на темы, лексику, соотношение игр и упражнений
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Количество уроков: {lessonCount}</Label>
                    <Slider
                      value={[lessonCount]}
                      onValueChange={([v]) => setLessonCount(v)}
                      min={2}
                      max={6}
                      step={1}
                      className="mt-2"
                    />
                    <p className="text-xs text-muted-foreground">
                      Примерно {Math.ceil(words.length / lessonCount)} слов на урок
                    </p>
                  </div>
                </div>

                <div className="bg-violet-50 dark:bg-violet-950/30 rounded-lg p-4 border border-violet-200 dark:border-violet-800">
                  <h4 className="font-medium text-violet-800 dark:text-violet-300 mb-2">
                    Что будет сгенерировано:
                  </h4>
                  <ul className="text-sm space-y-1 text-violet-700 dark:text-violet-400">
                    <li>✓ {lessonCount} структурированных уроков с прогрессией</li>
                    <li>✓ 3-5 упражнений на урок (языковые → речевые)</li>
                    <li>✓ Повторение слов из предыдущих уроков</li>
                    <li>✓ Учёт уровня {learnerLevel}</li>
                  </ul>
                </div>

                <Button 
                  onClick={generateMiniCourse} 
                  disabled={isGenerating || words.length === 0}
                  className="w-full bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Генерация курса...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Сгенерировать мини-курс
                    </>
                  )}
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="course"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-4"
              >
                {/* Course Overview */}
                <Card className="bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/50 dark:to-purple-950/50 border-violet-200 dark:border-violet-800">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Target className="w-5 h-5 text-violet-600" />
                      Обзор курса
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Уровень:</span>
                      <Badge>{generatedCourse.course_overview.learner_level}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Всего слов:</span>
                      <span className="font-medium">{generatedCourse.course_overview.total_words}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Уроков:</span>
                      <span className="font-medium">{generatedCourse.course_overview.lesson_count}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Lessons */}
                <Accordion 
                  type="single" 
                  collapsible 
                  value={activeLesson?.toString()}
                  onValueChange={(v) => setActiveLesson(v ? parseInt(v) : null)}
                  className="space-y-2"
                >
                  {generatedCourse.lessons.map((lesson) => (
                    <AccordionItem 
                      key={lesson.lesson_number} 
                      value={lesson.lesson_number.toString()}
                      className="border rounded-lg overflow-hidden"
                    >
                      <AccordionTrigger className="px-4 hover:no-underline hover:bg-muted/50">
                        <div className="flex items-center gap-3 text-left">
                          <div className="w-8 h-8 rounded-full bg-violet-100 dark:bg-violet-900 flex items-center justify-center text-violet-700 dark:text-violet-300 font-medium shrink-0">
                            {lesson.lesson_number}
                          </div>
                          <div>
                            <p className="font-medium">{lesson.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {lesson.new_words.length} новых слов • {lesson.activities?.length || 0} упражнений
                            </p>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-4 pb-4">
                        <div className="space-y-4">
                          {/* Goal */}
                          <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-3 border border-green-200 dark:border-green-800">
                            <p className="text-sm font-medium text-green-800 dark:text-green-300">
                              🎯 {lesson.goal}
                            </p>
                          </div>

                          {/* Words */}
                          <div className="flex flex-wrap gap-2">
                            {lesson.new_words.map((word, i) => (
                              <Badge key={i} variant="secondary">
                                {word}
                              </Badge>
                            ))}
                            {lesson.review_words.length > 0 && (
                              <>
                                <span className="text-xs text-muted-foreground self-center mx-1">
                                  повторение:
                                </span>
                                {lesson.review_words.map((word, i) => (
                                  <Badge key={`review-${i}`} variant="outline" className="opacity-70">
                                    {word}
                                  </Badge>
                                ))}
                              </>
                            )}
                          </div>

                          {/* Activities */}
                          <div className="space-y-2">
                            <p className="text-sm font-medium">Упражнения и игры:</p>
                            {lesson.activities?.map((activity, i) => (
                              <div 
                                key={i}
                                className="flex items-center gap-3 p-2 rounded-lg bg-muted/50"
                              >
                                <span className="text-lg shrink-0">
                                  {activityTypeIcons[activity.type] || "📝"}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm truncate">{activity.title}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {activityTypeLabels[activity.type] || activity.type}
                                  </p>
                                </div>
                                <Badge 
                                  variant="secondary" 
                                  className={`shrink-0 ${stageColors[activity.stage] || ''}`}
                                >
                                  {stageLabels[activity.stage] || activity.stage}
                                </Badge>
                              </div>
                            ))}
                          </div>

                          <Button variant="outline" size="sm" className="w-full">
                            <Play className="w-4 h-4 mr-2" />
                            Начать урок
                          </Button>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer with buttons - always visible */}
        {generatedCourse && (
          <div className="border-t px-6 py-4 shrink-0 bg-background flex gap-3">
            <Button variant="outline" onClick={resetCourse} className="flex-1">
              Создать новый
            </Button>
            {courseId && (
              <Button 
                onClick={saveLessons} 
                disabled={isSaving}
                className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Сохранение...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Сохранить в уроки
                  </>
                )}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
