import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  BookOpen,
  Gamepad2,
  Volume2,
  GripVertical,
  Rocket,
  Grid3X3,
  FileQuestion,
  Layers,
  X,
  ChevronUp,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useTTS } from "@/hooks/useTTS";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { BlasterGame } from "./BlasterGame";
import { MatchPairsGame } from "./MatchPairsGame";
import { PlaneGame } from "./PlaneGame";
import { SoupGame } from "./SoupGame";
import { TicTacToeGame } from "./TicTacToeGame";
import { PuzzleGame } from "./PuzzleGame";
import { CourseQuiz } from "./CourseQuiz";
import { ExerciseGenerator } from "./ExerciseGenerator";
import { GameShareButton } from "./GameShareButton";
import { GameConfigDialog, type GameConfig } from "./GameConfigDialog";
import { fetchModuleSoupSentences } from "@/lib/moduleSoupCache";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  example_sentence: string | null;
  difficulty: string | null;
  lesson_id: string | null;
}

interface LessonActivity {
  id: string;
  activity_type: "blaster" | "match_pairs" | "plane" | "tictactoe" | "puzzle" | "soup" | "quiz" | "flashcards" | "exercise";
  title: string | null;
  settings: Record<string, unknown>;
  order_index: number;
}

interface LessonEditorProps {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  targetLanguage?: string;
  languageProfileId?: string | null;
  onClose: () => void;
  onUpdate: () => void;
  /** Optimistic word-count hook: fires on every add/remove so parents
   *  (lesson map cards) can update the counter instantly, without waiting
   *  for the full refetch that onUpdate triggers. */
  onWordCountChange?: (lessonId: string, newCount: number) => void;
}

const activityTypes = [
  { type: "blaster", label: "Бластер", icon: Rocket, color: "bg-red-500" },
  { type: "match_pairs", label: "Найди пару", icon: Grid3X3, color: "bg-blue-500" },
  { type: "plane", label: "Кот-пилот", icon: Rocket, color: "bg-sky-500" },
  { type: "tictactoe", label: "Крестики-нолики", icon: Grid3X3, color: "bg-amber-500" },
  { type: "puzzle", label: "Пазл", icon: Layers, color: "bg-pink-500" },
  { type: "soup", label: "Суп-переводчик", icon: Sparkles, color: "bg-emerald-500" },
  { type: "quiz", label: "Тест", icon: FileQuestion, color: "bg-green-500" },
  { type: "flashcards", label: "Карточки", icon: Layers, color: "bg-purple-500" },
  { type: "ai_exercise", label: "AI Упражнение", icon: Sparkles, color: "bg-gradient-to-r from-primary to-accent" },
];

const difficultyColors: Record<string, string> = {
  A1: "bg-green/20 text-green",
  A2: "bg-green/30 text-green",
  B1: "bg-secondary/20 text-secondary",
  B2: "bg-secondary/30 text-secondary",
  C1: "bg-accent/20 text-accent",
  C2: "bg-accent/30 text-accent",
};

export function LessonEditor({
  lessonId,
  lessonTitle,
  courseId,
  courseTitle,
  targetLanguage = "unknown",
  languageProfileId,
  onClose,
  onUpdate,
  onWordCountChange,
}: LessonEditorProps) {
  const { toast } = useToast();
  const { speak, showUnavailable, setShowUnavailable } = useTTS();

  const [lessonWords, setLessonWords] = useState<Word[]>([]);
  const [courseWords, setCourseWords] = useState<Word[]>([]);
  const [activities, setActivities] = useState<LessonActivity[]>([]);
  const [sharedGames, setSharedGames] = useState<Map<string, { token: string; isActive: boolean }>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [selectedWordIds, setSelectedWordIds] = useState<Set<string>>(new Set());
  const [showAddWords, setShowAddWords] = useState(false);
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [availableWords, setAvailableWords] = useState<Word[]>([]);
  const [wordsToAdd, setWordsToAdd] = useState<Set<string>>(new Set());
  // Soup sentences configured at the MODULE level (Games tab). Reused as a
  // fallback for the lesson's Soup game so a lesson with a small word set
  // still gets rich, teacher-approved sentences instead of two-word AI output.
  const [moduleSoupSentences, setModuleSoupSentences] = useState<
    { original: string; words: string[] }[]
  >([]);

  useEffect(() => {
    fetchData();
  }, [lessonId]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Words attached to THIS lesson via the many-to-many junction.
      // A word can belong to several lessons at once, so we read membership
      // through lesson_words rather than the legacy words.lesson_id scalar.
      const { data: linkRows, error: linkErr } = await supabase
        .from("lesson_words")
        .select("word_id")
        .eq("lesson_id", lessonId);
      if (linkErr) throw linkErr;

      const lessonWordIds = (linkRows || []).map((r) => r.word_id);
      let lessonWordsData: Word[] = [];
      if (lessonWordIds.length > 0) {
        const { data, error } = await supabase
          .from("words")
          .select("*")
          .in("id", lessonWordIds)
          .order("word");
        if (error) throw error;
        lessonWordsData = data || [];
      }
      setLessonWords(lessonWordsData);

      // Fetch all module words for reference (courseId is actually moduleId)
      const { data: allWordsData, error: allWordsError } = await supabase
        .from("words")
        .select("*")
        .eq("module_id", courseId)
        .order("word");

      if (allWordsError) throw allWordsError;
      setCourseWords(allWordsData || []);

      // Fetch lesson activities
      const { data: activitiesData, error: activitiesError } = await supabase
        .from("lesson_activities")
        .select("*")
        .eq("lesson_id", lessonId)
        .order("order_index");

      if (activitiesError) throw activitiesError;
      setActivities((activitiesData || []) as LessonActivity[]);

      // Fetch shared games for this lesson
      const { data: sharedGamesData, error: sharedGamesError } = await supabase
        .from("shared_games")
        .select("game_type, public_token, is_active")
        .eq("lesson_id", lessonId);

      if (sharedGamesError) throw sharedGamesError;
      
      const gamesMap = new Map<string, { token: string; isActive: boolean }>();
      sharedGamesData?.forEach(sg => {
        gamesMap.set(sg.game_type, { token: sg.public_token, isActive: sg.is_active });
      });
      setSharedGames(gamesMap);

      // Load module-level Soup config (session-cached) so lesson Soup games
      // can reuse the sentences teachers built in the module's Games tab as a
      // fallback — without re-querying on every lesson open.
      const modSentences = await fetchModuleSoupSentences(courseId);
      setModuleSoupSentences(modSentences);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить данные урока",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const openAddWordsDialog = () => {
    // Available = module words not already linked to this lesson.
    const linkedIds = new Set(lessonWords.map((w) => w.id));
    setAvailableWords(courseWords.filter((w) => !linkedIds.has(w.id)));
    setWordsToAdd(new Set());
    setShowAddWords(true);
  };

  const addWordsToLesson = async () => {
    if (wordsToAdd.size === 0) return;

    try {
      // Insert links into lesson_words — this ADDS words to this lesson
      // without removing them from any other lesson they already belong to.
      const rows = Array.from(wordsToAdd).map((wordId) => ({
        lesson_id: lessonId,
        word_id: wordId,
      }));
      const { error } = await supabase
        .from("lesson_words")
        .upsert(rows, { onConflict: "lesson_id,word_id", ignoreDuplicates: true });

      if (error) throw error;

      const newLinked = new Set([...lessonWords.map((w) => w.id), ...wordsToAdd]);
      onWordCountChange?.(lessonId, newLinked.size);
      toast({ title: `Добавлено слов: ${wordsToAdd.size}` });
      setShowAddWords(false);
      fetchData();
      onUpdate();
    } catch (error) {
      console.error("Error adding words:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось добавить слова",
        variant: "destructive",
      });
    }
  };

  const removeWordFromLesson = async (wordId: string) => {
    try {
      // Remove link from THIS lesson only — the word keeps its other lessons.
      const { error } = await supabase
        .from("lesson_words")
        .delete()
        .eq("lesson_id", lessonId)
        .eq("word_id", wordId);

      if (error) throw error;

      const newList = lessonWords.filter((w) => w.id !== wordId);
      setLessonWords(newList);
      onWordCountChange?.(lessonId, newList.length);
      toast({ title: "Слово удалено из урока" });
      onUpdate();
    } catch (error) {
      console.error("Error removing word:", error);
    }
  };

  const removeSelectedWords = async () => {
    if (selectedWordIds.size === 0) return;

    try {
      const { error } = await supabase
        .from("lesson_words")
        .delete()
        .eq("lesson_id", lessonId)
        .in("word_id", Array.from(selectedWordIds));

      if (error) throw error;

      const newList = lessonWords.filter((w) => !selectedWordIds.has(w.id));
      setLessonWords(newList);
      onWordCountChange?.(lessonId, newList.length);
      setSelectedWordIds(new Set());
      toast({ title: `Удалено слов: ${selectedWordIds.size}` });
      onUpdate();
    } catch (error) {
      console.error("Error removing words:", error);
    }
  };


  const addActivity = async (activityType: string) => {
    try {
      const activity = activityTypes.find((a) => a.type === activityType);
      const { error } = await supabase.from("lesson_activities").insert({
        lesson_id: lessonId,
        activity_type: activityType,
        title: activity?.label || activityType,
        order_index: activities.length,
      });

      if (error) throw error;

      toast({ title: "Активность добавлена" });
      setShowAddActivity(false);
      fetchData();
    } catch (error) {
      console.error("Error adding activity:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось добавить активность",
        variant: "destructive",
      });
    }
  };

  const removeActivity = async (activityId: string) => {
    try {
      const { error } = await supabase
        .from("lesson_activities")
        .delete()
        .eq("id", activityId);

      if (error) throw error;

      setActivities((prev) => prev.filter((a) => a.id !== activityId));
      toast({ title: "Активность удалена" });
    } catch (error) {
      console.error("Error removing activity:", error);
    }
  };

  const moveActivity = async (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= activities.length) return;

    const newActivities = [...activities];
    [newActivities[index], newActivities[newIndex]] = [newActivities[newIndex], newActivities[index]];
    
    // Update order_index for both activities
    try {
      await Promise.all([
        supabase
          .from("lesson_activities")
          .update({ order_index: newIndex })
          .eq("id", activities[index].id),
        supabase
          .from("lesson_activities")
          .update({ order_index: index })
          .eq("id", activities[newIndex].id),
      ]);

      setActivities(newActivities.map((a, i) => ({ ...a, order_index: i })));
    } catch (error) {
      console.error("Error reordering activities:", error);
    }
  };

  const toggleWordSelection = (wordId: string) => {
    setSelectedWordIds((prev) => {
      const next = new Set(prev);
      if (next.has(wordId)) {
        next.delete(wordId);
      } else {
        next.add(wordId);
      }
      return next;
    });
  };

  const toggleAllWords = () => {
    if (selectedWordIds.size === lessonWords.length) {
      setSelectedWordIds(new Set());
    } else {
      setSelectedWordIds(new Set(lessonWords.map((w) => w.id)));
    }
  };

  const getConfig = (a: LessonActivity): GameConfig =>
    (a.settings as GameConfig | null) || {};

  const getGameWords = (a: LessonActivity): Word[] => {
    const cfg = getConfig(a);
    if (!cfg.selectedWordIds || cfg.selectedWordIds.length === 0) return lessonWords;
    const setIds = new Set(cfg.selectedWordIds);
    const filtered = lessonWords.filter((w) => setIds.has(w.id));
    return filtered.length > 0 ? filtered : lessonWords;
  };

  const updateActivitySettings = (id: string, settings: GameConfig) => {
    setActivities((prev) =>
      prev.map((a) => (a.id === id ? { ...a, settings: settings as Record<string, unknown> } : a))
    );
  };

  const renderActivityComponent = (activity: LessonActivity) => {
    const cfg = getConfig(activity);
    const baseWords = getGameWords(activity);
    const gameWords = cfg.maxRounds && cfg.maxRounds > 0 ? baseWords.slice(0, cfg.maxRounds) : baseWords;
    switch (activity.activity_type) {
      case "blaster":
        return (
          <BlasterGame
            courseId={courseId}
            courseTitle={`${lessonTitle} - Бластер`}
            words={gameWords}
            speedMultiplier={cfg.speedMultiplier}
          />
        );
      case "match_pairs":
        return (
          <MatchPairsGame
            courseId={courseId}
            courseTitle={`${lessonTitle} - Пары`}
            words={gameWords}
          />
        );
      case "plane":
        return (
          <PlaneGame
            courseId={courseId}
            courseTitle={`${lessonTitle} - Пилот`}
            words={gameWords}
            speedMultiplier={cfg.speedMultiplier}
          />
        );
      case "tictactoe":
        return (
          <TicTacToeGame
            courseId={courseId}
            courseTitle={`${lessonTitle} - Крестики`}
            words={gameWords}
          />
        );
      case "puzzle":
        return (
          <PuzzleGame
            courseId={courseId}
            courseTitle={`${lessonTitle} - Пазл`}
            words={gameWords}
          />
        );
      case "soup": {
        // Prefer the lesson's own custom sentences. Enforce a minimum length
        // (3 words for A1) so we never fall through to trivial two-word
        // phrases — if the lesson-level sentences are all too short, reuse
        // module-level ones (Games tab): first the subset whose words are all
        // in this lesson; otherwise the full module set.
        const MIN_WORDS = 3; // A1 default
        const longEnough = (s: { words: string[] }) => s.words.length >= MIN_WORDS;
        const lessonCustom = (cfg.customSentences || []).filter(longEnough);
        let effectiveSentences: { original: string; words: string[] }[] | undefined =
          lessonCustom.length > 0 ? lessonCustom : undefined;
        if (!effectiveSentences) {
          const modLong = moduleSoupSentences.filter(longEnough);
          if (modLong.length > 0) {
            const normalize = (s: string) => s.toLowerCase().trim().replace(/[.,!?;:"'«»„"]/g, "");
            const lessonSet = new Set(gameWords.map((w) => normalize(w.word)));
            const subset = modLong.filter((s) =>
              s.words.every((w) => lessonSet.has(normalize(w)))
            );
            effectiveSentences = subset.length > 0 ? subset : modLong;
          }
        }
        return (
          <SoupGame
            courseId={courseId}
            courseTitle={`${lessonTitle} - Суп`}
            words={gameWords}
            targetLanguage={targetLanguage}
            customSentences={effectiveSentences}
            maxRounds={cfg.maxRounds}
            moduleId={courseId}
          />
        );
      }
      case "quiz":
        return (
          <CourseQuiz
            courseId={courseId}
            courseTitle={`${lessonTitle} - Тест`}
            wordCount={gameWords.length}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
    <Sheet open onOpenChange={onClose}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-2xl overflow-y-auto"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <SheetHeader className="mb-6">
          <SheetTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Редактирование урока: {lessonTitle}
          </SheetTitle>
        </SheetHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Words Section */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <BookOpen className="w-5 h-5" />
                  Слова урока
                  <Badge variant="secondary">{lessonWords.length}</Badge>
                </h3>
                <div className="flex gap-2">
                  {selectedWordIds.size > 0 && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={removeSelectedWords}
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Удалить ({selectedWordIds.size})
                    </Button>
                  )}
                  <Button size="sm" onClick={openAddWordsDialog}>
                    <Plus className="w-4 h-4 mr-1" />
                    Добавить слова
                  </Button>
                </div>
              </div>

              {lessonWords.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground bg-muted/30 rounded-xl">
                  <BookOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>В уроке пока нет слов</p>
                  <Button
                    variant="link"
                    onClick={openAddWordsDialog}
                    className="mt-2"
                  >
                    Добавить слова из курса
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">
                          <Checkbox
                            checked={selectedWordIds.size === lessonWords.length && lessonWords.length > 0}
                            onCheckedChange={toggleAllWords}
                          />
                        </TableHead>
                        <TableHead>Слово</TableHead>
                        <TableHead>Перевод</TableHead>
                        <TableHead className="w-16">Ур.</TableHead>
                        <TableHead className="w-20"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {lessonWords.map((word) => (
                        <TableRow key={word.id}>
                          <TableCell>
                            <Checkbox
                              checked={selectedWordIds.has(word.id)}
                              onCheckedChange={() => toggleWordSelection(word.id)}
                            />
                          </TableCell>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {word.word}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => speak(word.word, targetLanguage)}
                              >
                                <Volume2 className="w-3 h-3" />
                              </Button>
                            </div>
                            {word.transcription && (
                              <span className="text-xs text-muted-foreground">
                                [{word.transcription}]
                              </span>
                            )}
                          </TableCell>
                          <TableCell>{word.translation}</TableCell>
                          <TableCell>
                            <Badge className={difficultyColors[word.difficulty || "A1"]}>
                              {word.difficulty || "A1"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => removeWordFromLesson(word.id)}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </section>

            {/* Activities Section */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5" />
                  Прикреплённые игры
                  <Badge variant="secondary">{activities.length}</Badge>
                </h3>
                <Button size="sm" onClick={() => setShowAddActivity(true)}>
                  <Plus className="w-4 h-4 mr-1" />
                  Добавить игру
                </Button>
              </div>

              {activities.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground bg-muted/30 rounded-xl">
                  <Gamepad2 className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>Игры не прикреплены</p>
                  <Button
                    variant="link"
                    onClick={() => setShowAddActivity(true)}
                    className="mt-2"
                  >
                    Добавить игру или упражнение
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {activities.map((activity, index) => {
                    const activityInfo = activityTypes.find(
                      (a) => a.type === activity.activity_type
                    );
                    const IconComponent = activityInfo?.icon || Gamepad2;

                    return (
                      <motion.div
                        key={activity.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center gap-2 p-3 bg-card rounded-xl border shadow-sm"
                      >
                        {/* Reorder buttons */}
                        <div className="flex flex-col gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            onClick={() => moveActivity(index, 'up')}
                            disabled={index === 0}
                          >
                            <ChevronUp className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5"
                            onClick={() => moveActivity(index, 'down')}
                            disabled={index === activities.length - 1}
                          >
                            <ChevronDown className="w-3 h-3" />
                          </Button>
                        </div>
                        
                        <div
                          className={`w-9 h-9 rounded-lg ${activityInfo?.color || "bg-muted"} flex items-center justify-center shrink-0`}
                        >
                          <IconComponent className="w-4 h-4 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-sm truncate">
                            {activity.title || activityInfo?.label}
                          </h4>
                          <p className="text-xs text-muted-foreground">
                            {lessonWords.length} слов
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {/* Share button for shareable games */}
                          {["blaster", "match_pairs", "plane", "tictactoe", "puzzle", "soup"].includes(activity.activity_type) && (
                            <>
                              <GameConfigDialog
                                activityId={activity.id}
                                gameType={activity.activity_type}
                                gameLabel={activity.title || activityInfo?.label || activity.activity_type}
                                lessonWords={lessonWords}
                                initial={getConfig(activity)}
                                onSaved={(cfg) => updateActivitySettings(activity.id, cfg)}
                              />
                              <GameShareButton
                                lessonId={lessonId}
                                lessonTitle={lessonTitle}
                                gameType={activity.activity_type as "blaster" | "match_pairs" | "plane" | "tictactoe" | "puzzle" | "soup"}
                                existingToken={sharedGames.get(activity.activity_type)?.token}
                                isActive={sharedGames.get(activity.activity_type)?.isActive || false}
                                onUpdate={fetchData}
                              />
                            </>
                          )}
                          {renderActivityComponent(activity)}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => removeActivity(activity.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Play Section with AI Exercises */}
            {lessonWords.length >= 4 && (
              <section>
                <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
                  <Sparkles className="w-5 h-5 text-primary" />
                  AI Упражнения и быстрая игра
                </h3>
                <div className="flex flex-wrap gap-2">
                  <ExerciseGenerator
                    words={lessonWords}
                    courseTitle={`${courseTitle} - ${lessonTitle}`}
                    courseId={courseId}
                    languageProfileId={languageProfileId}
                  />
                  <BlasterGame
                    courseId={courseId}
                    courseTitle={`${lessonTitle} - Бластер`}
                    words={lessonWords}
                  />
                  <MatchPairsGame
                    courseId={courseId}
                    courseTitle={`${lessonTitle} - Пары`}
                    words={lessonWords}
                  />
                  <CourseQuiz
                    courseId={courseId}
                    courseTitle={`${lessonTitle} - Тест`}
                    wordCount={lessonWords.length}
                  />
                </div>
              </section>
            )}
          </div>
        )}

        {/* Add Words Dialog */}
        <Dialog open={showAddWords} onOpenChange={setShowAddWords}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Добавить слова в урок</DialogTitle>
            </DialogHeader>
            {availableWords.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>Все слова курса уже добавлены в уроки</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="max-h-[400px] overflow-y-auto space-y-2">
                  {availableWords.map((word) => (
                    <label
                      key={word.id}
                      className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 cursor-pointer"
                    >
                      <Checkbox
                        checked={wordsToAdd.has(word.id)}
                        onCheckedChange={(checked) => {
                          setWordsToAdd((prev) => {
                            const next = new Set(prev);
                            if (checked) {
                              next.add(word.id);
                            } else {
                              next.delete(word.id);
                            }
                            return next;
                          });
                        }}
                      />
                      <div className="flex-1">
                        <span className="font-medium">{word.word}</span>
                        <span className="text-muted-foreground mx-2">—</span>
                        <span>{word.translation}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className={difficultyColors[word.difficulty || "A1"]}
                      >
                        {word.difficulty || "A1"}
                      </Badge>
                    </label>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-4 border-t">
                  <Button variant="outline" onClick={() => setShowAddWords(false)}>
                    Отмена
                  </Button>
                  <Button
                    onClick={addWordsToLesson}
                    disabled={wordsToAdd.size === 0}
                  >
                    Добавить ({wordsToAdd.size})
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Add Activity Dialog */}
        <Dialog open={showAddActivity} onOpenChange={setShowAddActivity}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Добавить игру или упражнение</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 pt-4">
              {activityTypes.map((activity) => (
                <motion.button
                  key={activity.type}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`p-4 rounded-xl ${activity.color} text-white text-left transition-shadow hover:shadow-lg`}
                  onClick={() => addActivity(activity.type)}
                >
                  <activity.icon className="w-8 h-8 mb-2" />
                  <h4 className="font-bold">{activity.label}</h4>
                </motion.button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </SheetContent>
    </Sheet>
    <TTSUnavailableDialog open={showUnavailable} onOpenChange={setShowUnavailable} />
    </>
  );
}
