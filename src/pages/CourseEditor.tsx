import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { 
  ArrowLeft, Home, Loader2, Globe, Plus, Trash2, 
  BookOpen, FileText, Edit2, Save, X, ArrowLeftRight, ChevronDown,
  Type, Volume2, Gamepad2, Target, Puzzle, Plane, Brain, Grid3X3, Briefcase, Sparkles
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useTTS } from "@/hooks/useTTS";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useIsModerator } from "@/hooks/useIsModerator";
import { supabase } from "@/integrations/supabase/client";
import { WordsImport } from "@/components/courses/WordsImport";
import { FroggyGameLauncher } from "@/components/courses/FroggyGame";
import { CourseQuiz } from "@/components/courses/CourseQuiz";
import { BlasterGame } from "@/components/courses/BlasterGame";
import { MatchPairsGame } from "@/components/courses/MatchPairsGame";
import { PlaneGame } from "@/components/courses/PlaneGame";
import { TicTacToeGame } from "@/components/courses/TicTacToeGame";
import { PuzzleGame } from "@/components/courses/PuzzleGame";
import { SoupGame } from "@/components/courses/SoupGame";
import { GameConfigDialog, type GameConfig } from "@/components/courses/GameConfigDialog";
import { MiniCourseGenerator } from "@/components/courses/MiniCourseGenerator";
import { LessonPath } from "@/components/courses/LessonPath";
import { LessonPlayer } from "@/components/courses/LessonPlayer";
import { WordsDistribution } from "@/components/courses/WordsDistribution";
import { TeacherMaterials } from "@/components/courses/TeacherMaterials";
import { AddToDictionaryButton } from "@/components/courses/AddToDictionaryButton";
import { usePersonalDictionary } from "@/hooks/usePersonalDictionary";
import { suggestTranslation } from "@/services/translationService";
import { getLanguageEnglishName } from "@/lib/languageNames";
import catPilot from "@/assets/games/cat-pilot.png";
import asteroidImg from "@/assets/games/asteroid.png";
import puzzlePiecesImg from "@/assets/games/puzzle-pieces.png";
import quizPaperImg from "@/assets/games/quiz-paper.png";
import capybaraTicTacToe from "@/assets/games/capybara-tictactoe-master.png";
import puzzleCharacterImg from "@/assets/games/puzzle-character.png";
import matchPairsImg from "@/assets/games/match-pairs-character.png";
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
import { TeacherGamesSection } from "@/components/courses/games/TeacherGamesSection";

// Now working with modules (formerly courses)
interface Module {
  id: string;
  title: string;
  description: string | null;
  difficulty: string | null;
  is_public: boolean;
  course_id: string | null;
  cover_image_url: string | null;
  age_group?: string | null;
}

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  order_index: number;
  word_count?: number;
}

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  example_sentence: string | null;
  difficulty: string | null;
  lesson_id: string | null;
}

type ModuleGameType = "quiz" | "blaster" | "match_pairs" | "plane" | "tictactoe" | "puzzle" | "soup";

const difficultyColors: Record<string, string> = {
  A1: "bg-green/20 text-green",
  A2: "bg-green/30 text-green",
  B1: "bg-secondary/20 text-secondary",
  B2: "bg-secondary/30 text-secondary",
  C1: "bg-accent/20 text-accent",
  C2: "bg-accent/30 text-accent",
};

export default function CourseEditor() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { isModerator } = useIsModerator();
  const { toast } = useToast();
  const { speak, showUnavailable, setShowUnavailable } = useTTS();
  const personalDict = usePersonalDictionary();

  const [module, setModule] = useState<Module | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [gameConfigs, setGameConfigs] = useState<Record<string, GameConfig>>({});
  const [languageProfileId, setLanguageProfileId] = useState<string | null>(null);
  const [targetLanguage, setTargetLanguage] = useState<string>("unknown");
  const [isLoading, setIsLoading] = useState(true);
  
  const [showAddLesson, setShowAddLesson] = useState(false);
  const [showAddWord, setShowAddWord] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonDescription, setNewLessonDescription] = useState("");
  const [isCreatingLesson, setIsCreatingLesson] = useState(false);

  const [newWord, setNewWord] = useState({
    word: "",
    translation: "",
    transcription: "",
    example_sentence: "",
    difficulty: "A1",
    lesson_id: "",
  });
  const [isCreatingWord, setIsCreatingWord] = useState(false);
  const [isSuggestingTranslation, setIsSuggestingTranslation] = useState(false);

  const handleSuggestTranslation = async () => {
    const w = newWord.word.trim();
    if (!w) {
      toast({ title: "Введите слово", description: "Сначала напишите слово для перевода" });
      return;
    }
    setIsSuggestingTranslation(true);
    try {
      const langName = getLanguageEnglishName(targetLanguage) || targetLanguage;
      const t = await suggestTranslation(w, langName, targetLanguage);
      if (t) {
        setNewWord((prev) => ({ ...prev, translation: t }));
        toast({ title: "Перевод предложен", description: "Проверьте и, при необходимости, отредактируйте." });
      } else {
        toast({
          title: "Перевод не найден",
          description: "Попробуйте изменить написание слова.",
          variant: "destructive",
        });
      }
    } catch (e) {
      toast({
        title: "Ошибка перевода",
        description: e instanceof Error ? e.message : "Попробуйте позже",
        variant: "destructive",
      });
    } finally {
      setIsSuggestingTranslation(false);
    }
  };

  // Track whether the current translation was AI-suggested (for highlighting).
  const [translationSuggestedFor, setTranslationSuggestedFor] = useState<string | null>(null);

  // Debounced auto-suggest when user types a word and leaves translation empty.
  useEffect(() => {
    const word = newWord.word.trim();
    if (!word || newWord.translation.trim()) return;
    const handle = window.setTimeout(async () => {
      // Recheck: user may have started typing translation manually
      if (!word || newWord.translation.trim()) return;
      setIsSuggestingTranslation(true);
      try {
        const langName = getLanguageEnglishName(targetLanguage) || targetLanguage;
        const t = await suggestTranslation(word, langName, targetLanguage);
        if (t) {
          setNewWord((prev) =>
            prev.word.trim() === word && !prev.translation.trim()
              ? { ...prev, translation: t }
              : prev,
          );
          setTranslationSuggestedFor(word);
        }
      } catch (e) {
        console.error("auto-suggest translation failed", e);
      } finally {
        setIsSuggestingTranslation(false);
      }
    }, 800);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newWord.word, targetLanguage]);

  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [selectedWordIds, setSelectedWordIds] = useState<Set<string>>(new Set());
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeLessonTitle, setActiveLessonTitle] = useState<string>("");
  const [distributionOpen, setDistributionOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user && id) {
      fetchModule();
    }
  }, [user, id]);

  // Auto-open a specific lesson when ?lesson=<id> is provided
  useEffect(() => {
    const lessonParam = searchParams.get("lesson");
    if (!lessonParam || lessons.length === 0 || activeLessonId) return;
    const lesson = lessons.find((l) => l.id === lessonParam);
    if (lesson) {
      setActiveLessonId(lesson.id);
      setActiveLessonTitle(lesson.title);
      // Clean URL so refresh doesn't keep reopening
      const next = new URLSearchParams(searchParams);
      next.delete("lesson");
      setSearchParams(next, { replace: true });
    }
  }, [lessons, searchParams, activeLessonId, setSearchParams]);

  const fetchModule = async () => {
    try {
      // Fire module + lessons + words + game config queries in parallel
      const [moduleRes, lessonsRes, wordsRes, gameConfigsRes] = await Promise.all([
        supabase.from("modules").select("*").eq("id", id).single(),
        supabase
          .from("lessons")
          .select("*")
          .eq("module_id", id)
          .order("order_index", { ascending: true }),
        supabase
          .from("words")
          .select("*")
          .eq("module_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("module_game_configs")
          .select("game_type, settings")
          .eq("module_id", id),
      ]);

      if (moduleRes.error) throw moduleRes.error;
      if (lessonsRes.error) throw lessonsRes.error;
      if (wordsRes.error) throw wordsRes.error;
      if (gameConfigsRes.error) throw gameConfigsRes.error;

      const moduleData = moduleRes.data;
      setModule(moduleData);
      setTargetLanguage(moduleData.target_language || "unknown");

      // Fetch language profile from parent course (non-blocking-ish)
      if (moduleData.course_id) {
        supabase
          .from("courses")
          .select("language_profile_id")
          .eq("id", moduleData.course_id)
          .single()
          .then(({ data: courseData }) => {
            if (courseData?.language_profile_id) {
              setLanguageProfileId(courseData.language_profile_id);
            }
          });
      }

      // Compute word counts per lesson from the many-to-many junction so
      // words shared across lessons are counted in each of them.
      const wordsData = wordsRes.data || [];
      const lessonIds = (lessonsRes.data || []).map((l: any) => l.id);
      const wordCountMap = new Map<string, number>();
      if (lessonIds.length > 0) {
        const { data: linkRows } = await supabase
          .from("lesson_words")
          .select("lesson_id")
          .in("lesson_id", lessonIds);
        for (const row of linkRows || []) {
          wordCountMap.set(row.lesson_id, (wordCountMap.get(row.lesson_id) || 0) + 1);
        }
      }

      const lessonsWithCounts = (lessonsRes.data || []).map((lesson: any) => ({
        ...lesson,
        word_count: wordCountMap.get(lesson.id) || 0,
      }));

      setLessons(lessonsWithCounts);
      setWords(wordsData);
      setGameConfigs(
        Object.fromEntries((gameConfigsRes.data || []).map((cfg) => [cfg.game_type, cfg.settings as GameConfig]))
      );
    } catch (error) {
      console.error("Error fetching module:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить модуль",
        variant: "destructive",
      });
      navigate("/courses");
    } finally {
      setIsLoading(false);
    }
  };

  const createLesson = async () => {
    if (!newLessonTitle.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите название урока",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingLesson(true);

    try {
      const { error } = await supabase
        .from("lessons")
        .insert({
          module_id: id,
          title: newLessonTitle,
          description: newLessonDescription || null,
          order_index: lessons.length,
        });

      if (error) throw error;

      toast({ title: "Урок создан! 🎉" });
      setShowAddLesson(false);
      setNewLessonTitle("");
      setNewLessonDescription("");
      fetchModule();
    } catch (error) {
      console.error("Error creating lesson:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось создать урок",
        variant: "destructive",
      });
    } finally {
      setIsCreatingLesson(false);
    }
  };

  const deleteLesson = async (lessonId: string) => {
    try {
      // First, unlink words from lesson (move them back to module's general list)
      const { error: wordsError } = await supabase
        .from("words")
        .update({ lesson_id: null })
        .eq("lesson_id", lessonId);

      if (wordsError) {
        console.error("Error unlinking words:", wordsError);
      }

      // Now delete the lesson
      const { error } = await supabase
        .from("lessons")
        .delete()
        .eq("id", lessonId);

      if (error) throw error;

      // Update local words state to reflect unlinked words
      setWords(prev => prev.map(w => 
        w.lesson_id === lessonId ? { ...w, lesson_id: null } : w
      ));
      setLessons(prev => prev.filter(l => l.id !== lessonId));
      toast({ 
        title: "Урок удалён",
        description: "Слова перемещены в общий список модуля"
      });
    } catch (error) {
      console.error("Error deleting lesson:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить урок",
        variant: "destructive",
      });
    }
  };

  const updateLesson = async (lessonId: string, title: string, description: string) => {
    try {
      const { error } = await supabase
        .from("lessons")
        .update({ title, description: description || null })
        .eq("id", lessonId);

      if (error) throw error;

      setLessons(prev => prev.map(l => 
        l.id === lessonId ? { ...l, title, description: description || null } : l
      ));
      toast({ title: "Урок обновлён" });
    } catch (error) {
      console.error("Error updating lesson:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось обновить урок",
        variant: "destructive",
      });
    }
  };

  const reorderLessons = async (reorderedLessons: Lesson[]) => {
    try {
      const updates = reorderedLessons.map((lesson, index) => 
        supabase
          .from("lessons")
          .update({ order_index: index })
          .eq("id", lesson.id)
      );
      
      await Promise.all(updates);
      
      setLessons(reorderedLessons.map((l, index) => ({ ...l, order_index: index })));
      toast({ title: "Порядок уроков сохранён" });
    } catch (error) {
      console.error("Error reordering lessons:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось сохранить порядок",
        variant: "destructive",
      });
    }
  };

  const startLesson = (lessonId: string) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (lesson) {
      setActiveLessonId(lessonId);
      setActiveLessonTitle(lesson.title);
    }
  };

  const handleLessonComplete = (score: number) => {
    fetchModule();
  };

  const getGameConfig = (gameType: ModuleGameType): GameConfig => gameConfigs[gameType] || {};

  const getConfiguredWords = (gameType: ModuleGameType) => {
    const config = getGameConfig(gameType);

    // Custom pairs override lesson words for match_pairs game
    if (gameType === "match_pairs" && config.customPairs && config.customPairs.length > 0) {
      const customWords: Word[] = config.customPairs.map((p, idx) => ({
        id: `custom-pair-${idx}`,
        word: p.front,
        translation: p.back,
        transcription: null,
        example_sentence: null,
        difficulty: null,
        lesson_id: null,
      }));
      return customWords.slice(0, config.maxRounds || customWords.length);
    }

    const selectedWords = config.selectedWordIds?.length
      ? words.filter((word) => config.selectedWordIds?.includes(word.id))
      : words;

    return selectedWords.slice(0, config.maxRounds || selectedWords.length);
  };

  const saveGameConfigLocally = (gameType: ModuleGameType, config: GameConfig) => {
    setGameConfigs((prev) => ({ ...prev, [gameType]: config }));
  };

  const renderGameSettingsButton = (gameType: ModuleGameType, gameLabel: string) => (
    <div className="absolute right-2 top-2 z-20" onClick={(event) => event.stopPropagation()}>
      <GameConfigDialog
        moduleId={id!}
        gameType={gameType}
        gameLabel={gameLabel}
        lessonWords={words}
        initial={getGameConfig(gameType)}
        onSaved={(config) => saveGameConfigLocally(gameType, config)}
      />
    </div>
  );

  const createWord = async () => {
    if (!newWord.word.trim() || !newWord.translation.trim()) {
      toast({
        title: "Ошибка",
        description: "Введите слово и перевод",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingWord(true);

    try {
      const { error } = await supabase
        .from("words")
        .insert({
          module_id: id,
          word: newWord.word,
          translation: newWord.translation,
          transcription: newWord.transcription || null,
          example_sentence: newWord.example_sentence || null,
          difficulty: newWord.difficulty as "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
          lesson_id: newWord.lesson_id || null,
        });

      if (error) throw error;

      toast({ title: "Слово добавлено! 🎉" });
      setShowAddWord(false);
      setNewWord({
        word: "",
        translation: "",
        transcription: "",
        example_sentence: "",
        difficulty: "A1",
        lesson_id: "",
      });
      fetchModule();
    } catch (error) {
      console.error("Error creating word:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось добавить слово",
        variant: "destructive",
      });
    } finally {
      setIsCreatingWord(false);
    }
  };

  const updateWord = async (wordData: Word) => {
    try {
      const { error } = await supabase
        .from("words")
        .update({
          word: wordData.word,
          translation: wordData.translation,
          transcription: wordData.transcription,
          example_sentence: wordData.example_sentence,
          difficulty: wordData.difficulty as "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
          lesson_id: wordData.lesson_id,
        })
        .eq("id", wordData.id);

      if (error) throw error;

      setWords(prev => prev.map(w => w.id === wordData.id ? wordData : w));
      setEditingWord(null);
      toast({ title: "Слово обновлено" });
    } catch (error) {
      console.error("Error updating word:", error);
    }
  };

  const deleteWord = async (wordId: string) => {
    try {
      const { error } = await supabase
        .from("words")
        .delete()
        .eq("id", wordId);

      if (error) throw error;

      setWords(prev => prev.filter(w => w.id !== wordId));
      setSelectedWordIds(prev => {
        const next = new Set(prev);
        next.delete(wordId);
        return next;
      });
      toast({ title: "Слово удалено" });
    } catch (error) {
      console.error("Error deleting word:", error);
    }
  };

  const toggleWordSelection = (wordId: string) => {
    setSelectedWordIds(prev => {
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
    if (selectedWordIds.size === words.length) {
      setSelectedWordIds(new Set());
    } else {
      setSelectedWordIds(new Set(words.map(w => w.id)));
    }
  };

  const deleteSelectedWords = async () => {
    if (selectedWordIds.size === 0) return;

    setIsDeletingBulk(true);
    try {
      const { error } = await supabase
        .from("words")
        .delete()
        .in("id", Array.from(selectedWordIds));

      if (error) throw error;

      setWords(prev => prev.filter(w => !selectedWordIds.has(w.id)));
      toast({ title: `Удалено слов: ${selectedWordIds.size}` });
      setSelectedWordIds(new Set());
    } catch (error) {
      console.error("Error deleting words:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить слова",
        variant: "destructive",
      });
    } finally {
      setIsDeletingBulk(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary via-primary to-primary/90">
        <header className="sticky top-0 z-50 bg-primary/90 backdrop-blur-lg border-b border-white/20">
          <div className="container mx-auto px-3 sm:px-4 py-3 flex items-center gap-2">
            <div className="h-9 w-9 rounded-md bg-white/10 animate-pulse" />
            <div className="h-6 w-48 rounded-md bg-white/10 animate-pulse" />
          </div>
        </header>
        <main className="container mx-auto px-3 sm:px-4 py-6 space-y-6">
          <div className="h-32 rounded-2xl bg-white/10 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-40 rounded-2xl bg-white/10 animate-pulse" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (!module) {
    return null;
  }

  return (
    <>
    <div className="min-h-screen bg-gradient-to-b from-primary via-primary to-primary/90">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-primary/90 backdrop-blur-lg border-b border-white/20">
        <div className="container mx-auto px-3 sm:px-4 py-3 flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 shrink-0 h-9 w-9"
            onClick={() => navigate("/courses")}
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-xl font-bold text-white truncate">{module.title}</h1>
            <Badge className={`${difficultyColors[module.difficulty || "A1"]} text-xs`}>
              {module.difficulty || "A1"}
            </Badge>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {languageProfileId && isModerator && (
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/10 hidden sm:inline-flex"
                onClick={() => navigate(`/language-rules/${languageProfileId}`)}
                title="База знаний языка — выученные ИИ правила"
              >
                <Sparkles className="w-4 h-4 mr-1" />
                База знаний
              </Button>
            )}
            <MiniCourseGenerator 
              courseId={id!} 
              courseTitle={module.title} 
              words={words} 
              targetLanguage={targetLanguage}
              languageProfileId={languageProfileId}
              defaultLevel={module.difficulty || undefined}
              defaultAge={module.age_group}
              onLessonsSaved={fetchModule}
              autoOpen={searchParams.get("generateMiniCourse") === "1"}
              compact
            />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-3 sm:px-4 py-4 sm:py-8 pb-24 md:pb-8">
        <Tabs defaultValue="lessons" className="space-y-4 sm:space-y-8">
          {/* Enhanced Tab Navigation */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-1.5 sm:p-2 border border-white/20">
            <TabsList className="grid grid-cols-4 gap-1 sm:gap-2 bg-transparent w-full">
              <TabsTrigger 
                value="lessons" 
                className="data-[state=active]:bg-white data-[state=active]:shadow-lg data-[state=active]:text-primary
                           text-white/80 hover:text-white hover:bg-white/10 rounded-xl py-2.5 sm:py-3 px-1.5 sm:px-4 transition-all duration-300 gap-1 sm:gap-2"
              >
                <BookOpen className="w-5 h-5 shrink-0" />
                <span className="font-bold hidden sm:inline">Уроки</span>
                <span className="bg-primary/20 data-[state=active]:bg-primary/10 px-1.5 sm:px-2 py-0.5 rounded-full text-xs font-bold">
                  {lessons.length}
                </span>
              </TabsTrigger>
              <TabsTrigger 
                value="words" 
                className="data-[state=active]:bg-white data-[state=active]:shadow-lg data-[state=active]:text-secondary
                           text-white/80 hover:text-white hover:bg-white/10 rounded-xl py-2.5 sm:py-3 px-1.5 sm:px-4 transition-all duration-300 gap-1 sm:gap-2"
              >
                <Type className="w-5 h-5 shrink-0" />
                <span className="font-bold hidden sm:inline">Словарь</span>
                <span className="bg-secondary/20 data-[state=active]:bg-secondary/10 px-1.5 sm:px-2 py-0.5 rounded-full text-xs font-bold">
                  {words.length}
                </span>
              </TabsTrigger>
              <TabsTrigger 
                value="games" 
                className="data-[state=active]:bg-white data-[state=active]:shadow-lg data-[state=active]:text-accent
                           text-white/80 hover:text-white hover:bg-white/10 rounded-xl py-2.5 sm:py-3 px-1.5 sm:px-4 transition-all duration-300 gap-1 sm:gap-2"
              >
                <Gamepad2 className="w-5 h-5 shrink-0" />
                <span className="font-bold hidden sm:inline">Игры</span>
                
              </TabsTrigger>
              <TabsTrigger 
                value="materials" 
                className="data-[state=active]:bg-white data-[state=active]:shadow-lg data-[state=active]:text-purple-600
                           text-white/80 hover:text-white hover:bg-white/10 rounded-xl py-2.5 sm:py-3 px-1.5 sm:px-4 transition-all duration-300 gap-1 sm:gap-2"
              >
                <Briefcase className="w-5 h-5 shrink-0" />
                <span className="font-bold hidden sm:inline">Материалы</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Lessons Tab */}
          <TabsContent value="lessons" className="space-y-6">
            {/* Light Background Container for Lessons */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-br from-green-50 via-emerald-50/80 to-teal-50/60 rounded-2xl sm:rounded-3xl p-3 sm:p-6 md:p-8 shadow-xl border border-green-100/50"
            >
              {/* Section Header */}
              <div className="flex items-center gap-3 mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-border/50">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg shrink-0">
                  <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-bold text-foreground">Структура курса</h2>
                  <p className="text-muted-foreground text-xs sm:text-sm hidden sm:block">Создавайте и упорядочивайте уроки для последовательного обучения</p>
                </div>
              </div>

              {/* Lesson Path */}
              <LessonPath
                lessons={lessons}
                courseId={id!}
                courseTitle={module.title}
                targetLanguage={targetLanguage}
                onStartLesson={startLesson}
                onEditLesson={updateLesson}
                onDeleteLesson={deleteLesson}
                onReorderLessons={reorderLessons}
                onAddLesson={() => setShowAddLesson(true)}
                onRefresh={fetchModule}
                onLessonWordCountChange={(lessonId, newCount) =>
                  setLessons((prev) =>
                    prev.map((l) =>
                      l.id === lessonId ? { ...l, word_count: newCount } : l,
                    ),
                  )
                }
              />
            </motion.div>

            {/* Add Lesson Dialog */}
            <Dialog open={showAddLesson} onOpenChange={setShowAddLesson}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Добавить урок</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Название урока</Label>
                    <Input
                      value={newLessonTitle}
                      onChange={(e) => setNewLessonTitle(e.target.value)}
                      placeholder="Урок 1: Приветствия"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Описание (опционально)</Label>
                    <Textarea
                      value={newLessonDescription}
                      onChange={(e) => setNewLessonDescription(e.target.value)}
                      placeholder="О чём этот урок..."
                      className="resize-none"
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={() => setShowAddLesson(false)}
                      className="flex-1"
                    >
                      Отмена
                    </Button>
                    <Button
                      onClick={createLesson}
                      disabled={isCreatingLesson}
                      className="flex-1 bg-primary text-white"
                    >
                      {isCreatingLesson ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        "Создать"
                      )}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Words Tab */}
          <TabsContent value="words" className="space-y-6">
            {/* Light Yellow Background Container */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-br from-yellow-50 via-amber-50/80 to-orange-50/60 rounded-2xl sm:rounded-3xl p-3 sm:p-6 md:p-8 shadow-xl border border-yellow-100/50"
            >
              {/* Section Header */}
              <div className="flex items-center justify-between gap-3 flex-wrap mb-6 pb-4 border-b border-amber-200/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-secondary to-amber-400 flex items-center justify-center shadow-lg shrink-0">
                    <Type className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-foreground truncate">Словарь модуля</h2>
                    <p className="text-muted-foreground text-xs sm:text-sm hidden sm:block">Добавляйте слова и распределяйте их по урокам</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => setShowAddWord(true)}
                    size="sm"
                    className="gap-1.5 bg-secondary text-secondary-foreground font-bold shadow-lg hover:shadow-xl"
                  >
                    <Plus className="w-4 h-4" />
                    <span className="hidden xs:inline">Добавить</span>
                  </Button>
                  <WordsImport 
                    courseId={id!} 
                    onImportComplete={fetchModule}
                  />
                </div>
              </div>

              {/* Bulk Actions Bar */}
              {selectedWordIds.size > 0 && (
                <div className="flex items-center gap-4 bg-destructive/20 rounded-xl p-4 border border-destructive/30 mb-4">
                  <span className="text-foreground font-medium">
                    Выбрано слов: <strong>{selectedWordIds.size}</strong>
                  </span>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={deleteSelectedWords}
                    disabled={isDeletingBulk}
                    className="gap-2"
                  >
                    {isDeletingBulk ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                    Удалить выбранные
                  </Button>
                </div>
              )}

              {/* Word Distribution (collapsible) */}
              {words.length > 0 && lessons.length > 0 && (
                <div className="bg-amber-100/50 rounded-2xl mb-4 border border-amber-200/50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setDistributionOpen((v) => !v)}
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-amber-100/70 transition-colors"
                    aria-expanded={distributionOpen}
                  >
                    <div className="flex items-center gap-3">
                      <ArrowLeftRight className="w-5 h-5 text-amber-600" />
                      <h3 className="font-bold text-foreground text-left">Распределение по урокам</h3>
                      <span className="text-xs text-muted-foreground hidden sm:inline">
                        {distributionOpen ? "Скрыть" : "Показать"}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-amber-700 transition-transform ${distributionOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {distributionOpen && (
                    <div className="px-4 pb-4">
                      <WordsDistribution
                        words={words}
                        lessons={lessons}
                        onUpdate={fetchModule}
                        targetLanguage={targetLanguage}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Words Table — desktop */}
              <div className="hidden md:block bg-white rounded-2xl shadow-lg overflow-hidden border border-amber-100">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={selectedWordIds.size === words.length && words.length > 0}
                        onCheckedChange={toggleAllWords}
                      />
                    </TableHead>
                    <TableHead>Слово</TableHead>
                    <TableHead>Перевод</TableHead>
                    <TableHead>Уровень</TableHead>
                    <TableHead className="w-20">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {words.map((word) => (
                    <TableRow key={word.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedWordIds.has(word.id)}
                          onCheckedChange={() => toggleWordSelection(word.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{word.word}</span>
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
                            {word.transcription}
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
                        <div className="flex items-center gap-1">
                          <AddToDictionaryButton
                            wordId={word.id}
                            added={personalDict.has(word.id)}
                            onAdd={personalDict.add}
                            onRemove={personalDict.remove}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setEditingWord(word)}
                          >
                            <Edit2 className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            onClick={() => deleteWord(word.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {words.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Type className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Словарь пуст</p>
                  <p className="text-sm">Добавьте слова вручную или импортируйте из файла</p>
                </div>
              )}
              </div>

              {/* Words Cards — mobile */}
              <div className="md:hidden space-y-2">
                <div className="flex items-center gap-2 mb-2">
                  <Checkbox
                    checked={selectedWordIds.size === words.length && words.length > 0}
                    onCheckedChange={toggleAllWords}
                  />
                  <span className="text-xs text-muted-foreground">Выбрать все</span>
                </div>
                {words.map((word) => (
                  <div
                    key={word.id}
                    className="bg-white rounded-xl p-3 shadow-sm border border-amber-100 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <Checkbox
                        checked={selectedWordIds.has(word.id)}
                        onCheckedChange={() => toggleWordSelection(word.id)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-foreground truncate">{word.word}</span>
                          <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={() => speak(word.word, targetLanguage)}>
                            <Volume2 className="w-3 h-3" />
                          </Button>
                          <Badge className={`${difficultyColors[word.difficulty || "A1"]} text-[10px] px-1.5 py-0 shrink-0`}>
                            {word.difficulty || "A1"}
                          </Badge>
                        </div>
                        {word.transcription && (
                          <span className="text-[11px] text-muted-foreground">{word.transcription}</span>
                        )}
                        <p className="text-sm text-muted-foreground">{word.translation}</p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <AddToDictionaryButton
                          wordId={word.id}
                          added={personalDict.has(word.id)}
                          onAdd={personalDict.add}
                          onRemove={personalDict.remove}
                        />
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingWord(word)}>
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteWord(word.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
                {words.length === 0 && (
                  <div className="text-center py-12 text-muted-foreground">
                    <Type className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Словарь пуст</p>
                    <p className="text-sm">Добавьте слова вручную или импортируйте из файла</p>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Add Word Dialog */}
            <Dialog open={showAddWord} onOpenChange={setShowAddWord}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Добавить слово</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Слово</Label>
                      <Input
                        value={newWord.word}
                        onChange={(e) => setNewWord({ ...newWord, word: e.target.value })}
                        placeholder="Слово"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Label>Перевод</Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleSuggestTranslation}
                          disabled={!newWord.word.trim() || isSuggestingTranslation}
                          className="h-6 px-2 text-xs gap-1 text-primary hover:text-primary"
                          title="Подсказать перевод на русский"
                        >
                          {isSuggestingTranslation ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Sparkles className="w-3 h-3" />
                          )}
                          Подсказать
                        </Button>
                      </div>
                      <Input
                        value={newWord.translation}
                        onChange={(e) => {
                          setNewWord({ ...newWord, translation: e.target.value });
                          if (translationSuggestedFor) setTranslationSuggestedFor(null);
                        }}
                        placeholder="Перевод"
                        className={
                          translationSuggestedFor && translationSuggestedFor === newWord.word.trim()
                            ? "border-amber-400 dark:border-amber-500 bg-amber-50 dark:bg-amber-900/20 focus-visible:ring-amber-400"
                            : undefined
                        }
                      />
                      {translationSuggestedFor && translationSuggestedFor === newWord.word.trim() && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-400 inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Подсказано AI — проверьте и отредактируйте при необходимости
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Транскрипция (опционально)</Label>
                    <Input
                      value={newWord.transcription}
                      onChange={(e) => setNewWord({ ...newWord, transcription: e.target.value })}
                      placeholder="[транскрипция]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Пример предложения (опционально)</Label>
                    <Textarea
                      value={newWord.example_sentence}
                      onChange={(e) => setNewWord({ ...newWord, example_sentence: e.target.value })}
                      placeholder="Пример использования слова..."
                      className="resize-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Уровень сложности</Label>
                      <Select
                        value={newWord.difficulty}
                        onValueChange={(value) => setNewWord({ ...newWord, difficulty: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="A1">A1</SelectItem>
                          <SelectItem value="A2">A2</SelectItem>
                          <SelectItem value="B1">B1</SelectItem>
                          <SelectItem value="B2">B2</SelectItem>
                          <SelectItem value="C1">C1</SelectItem>
                          <SelectItem value="C2">C2</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Урок</Label>
                      <Select
                        value={newWord.lesson_id || "none"}
                        onValueChange={(value) => setNewWord({ ...newWord, lesson_id: value === "none" ? "" : value })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Без урока" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Без урока</SelectItem>
                          {lessons.map((lesson) => (
                            <SelectItem key={lesson.id} value={lesson.id}>
                              {lesson.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      onClick={() => setShowAddWord(false)}
                      className="flex-1"
                    >
                      Отмена
                    </Button>
                    <Button
                      onClick={createWord}
                      disabled={isCreatingWord}
                      className="flex-1 bg-primary text-white"
                    >
                      {isCreatingWord ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        "Добавить"
                      )}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* Edit Word Dialog */}
            <Dialog open={!!editingWord} onOpenChange={() => setEditingWord(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Редактировать слово</DialogTitle>
                </DialogHeader>
                {editingWord && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Слово</Label>
                        <Input
                          value={editingWord.word}
                          onChange={(e) => setEditingWord({ ...editingWord, word: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Перевод</Label>
                        <Input
                          value={editingWord.translation}
                          onChange={(e) => setEditingWord({ ...editingWord, translation: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Транскрипция</Label>
                      <Input
                        value={editingWord.transcription || ""}
                        onChange={(e) => setEditingWord({ ...editingWord, transcription: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Пример предложения</Label>
                      <Textarea
                        value={editingWord.example_sentence || ""}
                        onChange={(e) => setEditingWord({ ...editingWord, example_sentence: e.target.value })}
                        className="resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Уровень</Label>
                        <Select
                          value={editingWord.difficulty || "A1"}
                          onValueChange={(value) => setEditingWord({ ...editingWord, difficulty: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="A1">A1</SelectItem>
                            <SelectItem value="A2">A2</SelectItem>
                            <SelectItem value="B1">B1</SelectItem>
                            <SelectItem value="B2">B2</SelectItem>
                            <SelectItem value="C1">C1</SelectItem>
                            <SelectItem value="C2">C2</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Урок</Label>
                        <Select
                          value={editingWord.lesson_id || "none"}
                          onValueChange={(value) => setEditingWord({ ...editingWord, lesson_id: value === "none" ? null : value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Без урока" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Без урока</SelectItem>
                            {lessons.map((lesson) => (
                              <SelectItem key={lesson.id} value={lesson.id}>
                                {lesson.title}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <Button
                        variant="outline"
                        onClick={() => setEditingWord(null)}
                        className="flex-1"
                      >
                        Отмена
                      </Button>
                      <Button
                        onClick={() => updateWord(editingWord)}
                        className="flex-1 bg-primary text-white"
                      >
                        Сохранить
                      </Button>
                    </div>
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Games Tab */}
          <TabsContent value="games" className="space-y-6">
            {/* Orange Gradient Background Container */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-gradient-to-br from-orange-50 via-red-50/80 to-amber-50/60 rounded-3xl p-6 md:p-8 shadow-xl border border-orange-100/50"
            >
              {/* Section Header */}
              <div className="flex items-center gap-4 mb-6 pb-4 border-b border-orange-200/50">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-accent to-orange-500 flex items-center justify-center shadow-lg">
                  <Gamepad2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
                    Учить играя! <span className="text-2xl">🎮</span>
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    Закрепляйте {words.length} слов в увлекательных мини-играх
                  </p>
                </div>
              </div>

              {/* Games Grid */}
              <div className="grid grid-cols-2 gap-3 md:gap-6">
              {/* Quiz Card */}
              <CourseQuiz 
                courseId={id!} 
                courseTitle={module.title} 
                wordCount={getConfiguredWords("quiz").length}
                targetLanguage={targetLanguage}
                selectedWordIds={getGameConfig("quiz").selectedWordIds}
                maxRounds={getGameConfig("quiz").maxRounds}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("quiz").length >= 4 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-violet-500 via-purple-500 to-indigo-500 ${getConfiguredWords("quiz").length >= 4 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("quiz", "Викторина")}
                    {/* Mobile */}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <img src={quizPaperImg} alt="Викторина" className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Викторина</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Выбери перевод</p>
                    </div>
                    {/* Desktop */}
                    <div className="hidden md:block p-5">
                      <img src={quizPaperImg} alt="Викторина" className="absolute -bottom-4 -right-4 w-32 h-32 object-contain opacity-80 group-hover:scale-110 transition-transform" />
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center"><FileText className="w-7 h-7 text-white drop-shadow-md" /></div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Викторина</h3>
                          <p className="text-sm text-white/80">Выбери правильный перевод</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />
              {/* Blaster Card */}
              <BlasterGame 
                courseId={id!} 
                courseTitle={module.title} 
                words={getConfiguredWords("blaster")}
                speedMultiplier={getGameConfig("blaster").speedMultiplier || 1}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("blaster").length >= 4 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-orange-400 via-amber-400 to-yellow-300 ${getConfiguredWords("blaster").length >= 4 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("blaster", "Бластер")}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <img src={asteroidImg} alt="Бластер" className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Бластер</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Стреляй по переводам</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <img src={asteroidImg} alt="Бластер" className="absolute -bottom-4 -right-4 w-32 h-32 object-contain opacity-80 group-hover:scale-110 transition-transform" />
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center"><Target className="w-7 h-7 text-white drop-shadow-md" /></div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Бластер</h3>
                          <p className="text-sm text-white/80">Стреляй по правильным переводам</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

              {/* Match Pairs Card */}
              <MatchPairsGame 
                courseId={id!} 
                courseTitle={module.title} 
                words={getConfiguredWords("match_pairs")}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("match_pairs").length >= 4 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-pink-500 via-rose-400 to-red-400 ${getConfiguredWords("match_pairs").length >= 4 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("match_pairs", "Найди пару")}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <img src={matchPairsImg} alt="Найди пару" className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Найди пару</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Соедини слова</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <img src={matchPairsImg} alt="Найди пару" loading="lazy" className="absolute -bottom-4 -right-4 w-32 h-32 object-contain opacity-80 group-hover:scale-110 transition-transform" />
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center"><Grid3X3 className="w-7 h-7 text-white drop-shadow-md" /></div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Найди пару</h3>
                          <p className="text-sm text-white/80">Соедини слова с переводами</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

              {/* Cat Pilot Game Card */}
              <PlaneGame 
                courseId={id!} 
                courseTitle={module.title} 
                words={getConfiguredWords("plane")}
                speedMultiplier={getGameConfig("plane").speedMultiplier || 1}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("plane").length >= 3 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-sky-400 via-cyan-400 to-blue-500 ${getConfiguredWords("plane").length >= 3 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("plane", "Кот-пилот")}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <img src={catPilot} alt="Кот-пилот" className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Кот-пилот</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Лети сквозь облака</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <img src={catPilot} alt="Кот-пилот" className="absolute top-1/2 -translate-y-1/2 right-2 translate-x-[10%] w-40 h-40 object-contain opacity-95 group-hover:scale-110 transition-transform" />
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center"><Plane className="w-7 h-7 text-white drop-shadow-md rotate-[-30deg]" /></div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Кот-пилот</h3>
                          <p className="text-sm text-white/80">Лети сквозь облака с переводами</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

              {/* Tic-Tac-Toe Card */}
              <TicTacToeGame 
                courseId={id!} 
                courseTitle={module.title} 
                words={getConfiguredWords("tictactoe")}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.38 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("tictactoe").length >= 9 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-amber-400 via-orange-400 to-red-400 ${getConfiguredWords("tictactoe").length >= 9 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("tictactoe", "Крестики-нолики")}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <img src={capybaraTicTacToe} alt="Крестики-нолики" className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Крестики-нолики</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Переведи — сделай ход</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <img src={capybaraTicTacToe} alt="Капибара" className="absolute -bottom-2 -right-2 w-28 h-28 object-contain opacity-90 group-hover:scale-110 transition-transform" />
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center"><Grid3X3 className="w-7 h-7 text-white drop-shadow-md" /></div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Крестики-нолики</h3>
                          <p className="text-sm text-white/80">Переведи слово — сделай ход</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

              {/* Puzzle Game Card */}
              <PuzzleGame 
                courseId={id!} 
                courseTitle={module.title} 
                words={getConfiguredWords("puzzle")}
                coverImageUrl={module.cover_image_url || undefined}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.42 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("puzzle").length >= 4 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-500 ${getConfiguredWords("puzzle").length >= 4 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("puzzle", "Пазл")}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <img src={puzzlePiecesImg} alt="Пазл" className="w-20 h-20 object-contain mb-2 drop-shadow-lg" />
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Пазл</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Собери картинку</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <img src={puzzlePiecesImg} alt="Пазл" loading="lazy" className="absolute -bottom-4 -right-4 w-32 h-32 object-contain opacity-80 group-hover:scale-110 transition-transform" />
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center"><Puzzle className="w-7 h-7 text-white drop-shadow-md" /></div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Пазл</h3>
                          <p className="text-sm text-white/80">Собери картинку, разгадывая слова</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

              {/* Soup Translator Card */}
              <SoupGame
                courseId={id!}
                courseTitle={module.title}
                words={getConfiguredWords("soup")}
                targetLanguage={targetLanguage}
                learnerLevel={module.difficulty || "A1"}
                customSentences={getGameConfig("soup").customSentences}
                maxRounds={getGameConfig("soup").maxRounds}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.46 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={getConfiguredWords("soup").length >= 3 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-orange-500 via-amber-500 to-yellow-500 ${getConfiguredWords("soup").length >= 3 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    {renderGameSettingsButton("soup", "Суп-переводчик")}
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <div className="text-5xl mb-1 drop-shadow-lg">🫕</div>
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Суп-переводчик</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Собери предложение</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <div className="absolute -bottom-2 -right-2 text-7xl opacity-90 group-hover:scale-110 transition-transform">🫕</div>
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">🥕</div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Суп-переводчик</h3>
                          <p className="text-sm text-white/80">Перетащи слова в кастрюлю по порядку</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

              {/* Froggy Card */}
              <FroggyGameLauncher
                courseId={id!}
                courseTitle={module.title}
                words={words}
                moduleId={id!}
                renderTrigger={(onClick) => (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    whileHover={{ scale: 1.02, y: -4 }}
                    onClick={words.length >= 4 ? onClick : undefined}
                    className={`group relative overflow-hidden rounded-2xl shadow-lg bg-gradient-to-br from-emerald-500 via-green-500 to-teal-500 ${words.length >= 4 ? 'cursor-pointer active:scale-95' : 'opacity-60 cursor-not-allowed'} transition-transform`}
                  >
                    <div className="absolute top-0 right-0 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
                    <div className="flex flex-col items-center text-center px-3 pt-5 pb-4 md:hidden relative z-10">
                      <div className="text-5xl mb-1 drop-shadow-lg">🐸</div>
                      <h3 className="font-bold text-sm text-white drop-shadow-md">Лягушка ищет берег</h3>
                      <p className="text-[11px] text-white/70 mt-0.5">Прыгай по кочкам</p>
                    </div>
                    <div className="hidden md:block p-5">
                      <div className="absolute -bottom-2 -right-2 text-7xl opacity-90 group-hover:scale-110 transition-transform">🐸</div>
                      <div className="relative z-10 flex items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-2xl">🪷</div>
                        <div>
                          <h3 className="font-bold text-lg text-white drop-shadow-md">Лягушка ищет берег</h3>
                          <p className="text-sm text-white/80">Отвечай правильно и допрыгай до берега</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              />

            </div>
            </motion.div>

            {/* Empty State */}
            {words.length === 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-12 bg-white/10 rounded-2xl border border-white/20"
              >
                <Gamepad2 className="w-16 h-16 mx-auto mb-4 text-white/50" />
                <h3 className="text-xl font-bold text-white mb-2">Нет слов для игр</h3>
                <p className="text-white/70 mb-4">
                  Добавьте слова в словарь, чтобы начать играть
                </p>
                <Button
                  onClick={() => {
                    const tabsList = document.querySelector('[value="words"]');
                    if (tabsList) (tabsList as HTMLElement).click();
                  }}
                  className="bg-secondary text-secondary-foreground font-bold"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Добавить слова
                </Button>
              </motion.div>
            )}

            <TeacherGamesSection
              ownerId={user?.id || ""}
              moduleId={id!}
              courseId={module.course_id}
              languageProfileId={languageProfileId}
              targetLanguage={targetLanguage}
            />
          </TabsContent>

          {/* Teacher Materials Tab */}
          <TabsContent value="materials" className="space-y-6">
            <TeacherMaterials moduleId={id!} />
          </TabsContent>
        </Tabs>
      </main>

      {/* Lesson Player */}
      {activeLessonId && (
        <LessonPlayer
          lessonId={activeLessonId}
          lessonTitle={activeLessonTitle}
          targetLanguage={targetLanguage}
          isOpen={!!activeLessonId}
          onClose={() => setActiveLessonId(null)}
          onComplete={handleLessonComplete}
        />
      )}
    </div>
    <TTSUnavailableDialog open={showUnavailable} onOpenChange={setShowUnavailable} />
    </>
  );
}
