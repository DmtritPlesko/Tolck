import { useState, useEffect, useCallback, useRef } from "react";
import { motion, Reorder } from "framer-motion";
import { Plane as PlaneIcon } from "lucide-react";
import {
  Plus,
  Trash2,
  GripVertical,
  Image,
  FileText,
  Type,
  Gamepad2,
  Video,
  Minus,
  Upload,
  X,
  Loader2,
  Sparkles,
  Rocket,
  Grid3X3,
  FileQuestion,
  Layers,
  PenLine,
  ArrowUpDown,
  ArrowLeftRight,
  Languages,
  Keyboard,
  ListOrdered,
  PuzzleIcon,
  Eye,
  Settings,
  Globe,
  MessageCircle,
  Music,
  Link2,
  Link2Off,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { ExerciseEditor } from "./exercises/ExerciseEditor";
import { 
  FillBlanksExercise, 
  SortingExercise, 
  MatchArrowsExercise, 
  TranslationExercise, 
  MissingLettersExercise, 
  WordOrderExercise,
  FlashcardsExercise,
  QuizExercise,
  DialogueChoiceExercise,
} from "./exercises";
import { GameShareButton } from "./GameShareButton";
import { SmartImage } from "./SmartImage";

import type { Json } from "@/integrations/supabase/types";
import { cropToSquareBlob } from "@/lib/imageCrop";


interface LessonBlock {
  id: string;
  lesson_id: string;
  block_type: "text" | "image" | "file" | "audio" | "video_url" | "game" | "divider" | "exercise" | "wordwall";
  title: string | null;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  game_type: string | null;
  order_index: number;
  settings: Json;
}

interface Word {
  id: string;
  word: string;
  translation: string;
  example_sentence?: string;
  example_translation?: string;
}

interface Lesson {
  id: string;
  title: string;
  description: string | null;
}

interface ModuleInfo {
  target_language: string;
  native_language: string;
}

interface LessonLabProps {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  onClose: () => void;
  onUpdate?: () => void;
}

const blockTypeConfig = {
  text: { icon: Type, label: "Текст", color: "bg-blue-500" },
  image: { icon: Image, label: "Изображение", color: "bg-green-500" },
  file: { icon: FileText, label: "Файл", color: "bg-orange-500" },
  audio: { icon: Music, label: "Аудио", color: "bg-fuchsia-500" },
  video_url: { icon: Video, label: "Видео (YouTube)", color: "bg-red-500" },

  game: { icon: Gamepad2, label: "Игра", color: "bg-purple-500" },
  exercise: { icon: PuzzleIcon, label: "Упражнение", color: "bg-indigo-500" },
  wordwall: { icon: Globe, label: "Wordwall", color: "bg-teal-500" },
  divider: { icon: Minus, label: "Разделитель", color: "bg-gray-400" },
};

const gameTypeConfig = {
  blaster: { icon: Rocket, label: "Бластер", color: "bg-red-500" },
  match_pairs: { icon: Grid3X3, label: "Найди пару", color: "bg-blue-500" },
  tictactoe: { icon: Grid3X3, label: "Крестики-нолики", color: "bg-amber-500" },
  plane: { icon: PlaneIcon, label: "Самолёт", color: "bg-sky-500" },
  puzzle: { icon: PuzzleIcon, label: "Пазл", color: "bg-emerald-500" },
  soup: { icon: Gamepad2, label: "Суп-переводчик", color: "bg-orange-500" },
};

const exerciseTypeConfig = {
  flashcards: { icon: Layers, label: "Карточки", color: "bg-purple-500" },
  quiz: { icon: FileQuestion, label: "Тест", color: "bg-green-500" },
  fill_blanks: { icon: PenLine, label: "Заполни пропуски", color: "bg-amber-500" },
  sorting: { icon: ArrowUpDown, label: "Сортировка", color: "bg-cyan-500" },
  match_arrows: { icon: ArrowLeftRight, label: "Соедини стрелками", color: "bg-pink-500" },
  translation: { icon: Languages, label: "Перевод", color: "bg-emerald-500" },
  missing_letters: { icon: Keyboard, label: "Пропущенные буквы", color: "bg-violet-500" },
  word_order: { icon: ListOrdered, label: "Порядок слов", color: "bg-rose-500" },
  dialogue_choice: { icon: MessageCircle, label: "Диалог: выбор ответа", color: "bg-teal-500" },
};

export function LessonLab({
  lessonId,
  lessonTitle,
  courseId,
  onClose,
  onUpdate,
}: LessonLabProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [blocks, setBlocks] = useState<LessonBlock[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [lessonInfo, setLessonInfo] = useState<Lesson | null>(null);
  const [moduleInfo, setModuleInfo] = useState<ModuleInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [showAddGame, setShowAddGame] = useState(false);
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [editingExerciseBlock, setEditingExerciseBlock] = useState<LessonBlock | null>(null);
  const [uploadingBlockId, setUploadingBlockId] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [sharedGames, setSharedGames] = useState<Map<string, { token: string; isActive: boolean }>>(new Map());
  const [languageProfileId, setLanguageProfileId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      // 1. Try course's explicit language_profile_id
      const { data: course } = await supabase
        .from("courses")
        .select("language_profile_id, target_language")
        .eq("id", courseId)
        .maybeSingle();
      const explicit = (course as any)?.language_profile_id;
      if (explicit) {
        setLanguageProfileId(explicit);
        return;
      }
      // 2. Fallback — resolve by target_language code (course or first module)
      let code: string | null = (course as any)?.target_language ?? null;
      if (!code) {
        const { data: mod } = await supabase
          .from("modules")
          .select("target_language")
          .eq("course_id", courseId)
          .limit(1)
          .maybeSingle();
        code = (mod as any)?.target_language ?? null;
      }
      if (!code) return;
      const { data: profile } = await supabase
        .from("language_profiles")
        .select("id")
        .eq("language_code", code)
        .eq("is_confirmed", true)
        .order("confidence_score", { ascending: false })
        .limit(1)
        .maybeSingle();
      setLanguageProfileId((profile as any)?.id ?? null);
    })();
  }, [courseId]);

  const fetchSharedGames = useCallback(async () => {
    const { data } = await supabase
      .from("shared_games")
      .select("game_type, public_token, is_active")
      .eq("lesson_id", lessonId);
    const map = new Map<string, { token: string; isActive: boolean }>();
    data?.forEach((sg: any) => {
      map.set(sg.game_type, { token: sg.public_token, isActive: sg.is_active });
    });
    setSharedGames(map);
  }, [lessonId]);

  useEffect(() => {
    fetchSharedGames();
  }, [fetchSharedGames]);

  useEffect(() => {
    fetchData();
  }, [lessonId]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Fetch blocks, lesson-word links, and lesson info in parallel.
      const [blocksRes, linkRes, lessonRes] = await Promise.all([
        supabase
          .from("lesson_blocks")
          .select("*")
          .eq("lesson_id", lessonId)
          .order("order_index"),
        supabase
          .from("lesson_words")
          .select("word_id")
          .eq("lesson_id", lessonId),
        supabase
          .from("lessons")
          .select("id, title, description")
          .eq("id", lessonId)
          .single(),
      ]);

      if (blocksRes.error) throw blocksRes.error;
      setBlocks((blocksRes.data || []) as LessonBlock[]);

      // Resolve words for this lesson from the junction.
      const linkedIds = (linkRes.data || []).map((r) => r.word_id);
      let wordsData: any[] = [];
      if (linkedIds.length > 0) {
        const { data } = await supabase
          .from("words")
          .select("id, word, translation, example_sentence, example_translation")
          .in("id", linkedIds);
        wordsData = data || [];
      }
      setWords(wordsData);
      setLessonInfo(lessonRes.data);


      // Fetch module info (languages) via lesson's module_id
      const { data: lessonData } = await supabase
        .from("lessons")
        .select("module_id")
        .eq("id", lessonId)
        .single();

      if (lessonData?.module_id) {
        const { data: moduleData } = await supabase
          .from("modules")
          .select("target_language, native_language")
          .eq("id", lessonData.module_id)
          .single();
        if (moduleData) {
          setModuleInfo({
            target_language: moduleData.target_language || "unknown",
            native_language: moduleData.native_language || "ru",
          });
        }

        // If no words in lesson, fall back to module words
        if (wordsData.length === 0) {
          const { data: moduleWords } = await supabase
            .from("words")
            .select("id, word, translation, example_sentence, example_translation")
            .eq("module_id", lessonData.module_id)
            .limit(20);
          if (moduleWords?.length) {
            setWords(moduleWords);
          }
        }
      }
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

  // Generate exercise settings based on lesson words and materials
  const getDefaultExerciseSettings = (exerciseType: string) => {
    // Use words from the lesson (auto-generated from mini-course or manually added)
    const lessonWords = words.length > 0 ? words : [];
    
    switch (exerciseType) {
      case "fill_blanks":
        // Generate fill-blanks from example sentences
        const fillBlanksData = lessonWords
          .filter(w => w.example_sentence && w.word)
          .slice(0, 5)
          .map(w => ({
            text: w.example_sentence?.replace(new RegExp(w.word, 'gi'), '___') || `___ - ${w.translation}`,
            answer: w.word,
            hint: w.translation,
          }));
        return {
          sentences: fillBlanksData.length > 0 ? fillBlanksData : [
            { text: "Введите предложение с ___", answer: "ответ", hint: "подсказка" },
          ],
        };
        
      case "sorting":
        // Create sorting categories based on word difficulty or first letter
        const sortItems = lessonWords.slice(0, 6).map((w, i) => ({
          id: String(i + 1),
          text: w.word,
          category: i < 3 ? "Группа 1" : "Группа 2",
        }));
        return {
          items: sortItems.length > 0 ? sortItems : [
            { id: "1", text: "Слово 1", category: "Группа 1" },
            { id: "2", text: "Слово 2", category: "Группа 2" },
          ],
          categories: ["Группа 1", "Группа 2"],
          instruction: "Распределите слова по категориям",
        };
        
      case "match_arrows":
        // Use word-translation pairs
        const matchPairs = lessonWords.slice(0, 6).map(w => ({
          left: w.word,
          right: w.translation,
        }));
        return {
          pairs: matchPairs.length > 0 ? matchPairs : [
            { left: "Слово", right: "Перевод" },
          ],
        };
        
      case "translation":
        // Use example sentences for translation exercises
        const translationData = lessonWords
          .filter(w => w.example_sentence && w.example_translation)
          .slice(0, 5)
          .map(w => ({
            source: w.example_sentence!,
            target: w.example_translation!,
          }));
        return {
          sentences: translationData.length > 0 ? translationData : [
            { source: "Исходное предложение", target: "Перевод предложения" },
          ],
          sourceLang: "Изучаемый язык",
          targetLang: "Родной язык",
        };
        
      case "missing_letters":
        // Use words for missing letters exercise
        const missingLettersData = lessonWords.slice(0, 8).map(w => ({
          word: w.word,
          translation: w.translation,
        }));
        return {
          words: missingLettersData.length > 0 ? missingLettersData : [
            { word: "Слово", translation: "Перевод" },
          ],
          hidePercentage: 40,
        };
        
      case "word_order":
        // Generate word order from example sentences
        const wordOrderData = lessonWords
          .filter(w => w.example_sentence)
          .slice(0, 5)
          .map(w => ({
            correctOrder: w.example_sentence!.split(/\s+/),
            translation: w.example_translation || w.translation,
          }));
        return {
          sentences: wordOrderData.length > 0 ? wordOrderData : [
            { correctOrder: ["Составьте", "предложение", "правильно"], translation: "Подсказка" },
          ],
        };
      case "dialogue_choice":
        const dialogueCount = 5;
        const dialogueItems = lessonWords.slice(0, dialogueCount).map((w) => ({
          word: w.word,
          translation: w.translation,
          question: `Do you know "${w.word}"?`,
          word_in: "question" as const,
          options: [
            { id: "A", text: `Yes, it means "${w.translation}".` },
            { id: "B", text: "No, I have never heard it." },
            { id: "C", text: "It depends on the context." },
          ],
          correct: "A",
          explanation: "Используйте AI-генерацию для естественных диалогов.",
        }));
        return {
          count: dialogueCount,
          items: dialogueItems.length > 0
            ? dialogueItems
            : [
                {
                  word: "",
                  translation: "",
                  question: "Введите вопрос",
                  word_in: "question",
                  options: [
                    { id: "A", text: "Вариант A" },
                    { id: "B", text: "Вариант B" },
                    { id: "C", text: "Вариант C" },
                  ],
                  correct: "A",
                  explanation: "",
                },
              ],
        };
      default:
        return {};
    }
  };

  // AI-powered exercise generation
  const generateExerciseWithAI = async (
    exerciseType: string,
    extraOptions?: Record<string, unknown>,
  ) => {
    if (words.length === 0) {
      toast({
        title: "Нет слов",
        description: "Добавьте слова в урок для генерации упражнения",
        variant: "destructive",
      });
      return null;
    }

    setIsGeneratingAI(true);
    try {
      const response = await supabase.functions.invoke("generate-exercise-content", {
        body: {
          exerciseType,
          words: words.map(w => ({
            word: w.word,
            translation: w.translation,
            example_sentence: w.example_sentence,
            example_translation: w.example_translation,
          })),
          lessonTitle: lessonInfo?.title || lessonTitle,
          lessonDescription: lessonInfo?.description,
          targetLanguage: moduleInfo?.target_language,
          nativeLanguage: moduleInfo?.native_language,
          languageProfileId,
          moduleId: courseId,
          lessonId,
          ...(extraOptions || {}),
        },
      });

      if (response.error) {
        throw new Error(response.error.message);
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      toast({ title: "Упражнение сгенерировано AI" });
      return response.data.settings;
    } catch (error) {
      console.error("AI generation error:", error);
      toast({
        title: "Ошибка генерации",
        description: error instanceof Error ? error.message : "Не удалось сгенерировать упражнение",
        variant: "destructive",
      });
      // Fallback to template-based generation
      return getDefaultExerciseSettings(exerciseType);
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const addBlock = async (blockType: LessonBlock["block_type"], gameType?: string, exerciseType?: string) => {
    try {
      let title = null;
      let defaultSettings = {};
      
      if (blockType === "game" && gameType) {
        title = gameTypeConfig[gameType as keyof typeof gameTypeConfig]?.label;
      } else if (blockType === "exercise" && exerciseType) {
        title = exerciseTypeConfig[exerciseType as keyof typeof exerciseTypeConfig]?.label;
        defaultSettings = getDefaultExerciseSettings(exerciseType);
      }
      
      const newBlock: {
        lesson_id: string;
        block_type: string;
        title: string | null;
        content: string | null;
        game_type: string | null;
        order_index: number;
        settings: Json;
      } = {
        lesson_id: lessonId,
        block_type: blockType,
        title,
        content: blockType === "text" ? "" : null,
        game_type: blockType === "game" ? gameType : (blockType === "exercise" ? exerciseType : null),
        order_index: blocks.length,
        settings: defaultSettings as Json,
      };

      const { data, error } = await supabase
        .from("lesson_blocks")
        .insert(newBlock)
        .select()
        .single();

      if (error) throw error;

      setBlocks((prev) => [...prev, data as LessonBlock]);
      setShowAddBlock(false);
      setShowAddGame(false);
      setShowAddExercise(false);
      
      // Open exercise editor if it's an exercise block
      if (blockType === "exercise" && data) {
        setEditingExerciseBlock(data as LessonBlock);
      }
      
      toast({ title: "Блок добавлен" });
    } catch (error) {
      console.error("Error adding block:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось добавить блок",
        variant: "destructive",
      });
    }
  };

  // Debounced persistence: coalesce rapid keystrokes into a single DB write per block.
  const pendingUpdatesRef = useRef<Map<string, Partial<LessonBlock>>>(new Map());
  const updateTimersRef = useRef<Map<string, number>>(new Map());

  const flushBlockUpdate = useCallback(async (blockId: string) => {
    const updates = pendingUpdatesRef.current.get(blockId);
    if (!updates || Object.keys(updates).length === 0) return;
    pendingUpdatesRef.current.delete(blockId);
    try {
      const { error } = await supabase
        .from("lesson_blocks")
        .update(updates)
        .eq("id", blockId);
      if (error) throw error;
    } catch (error) {
      console.error("Error updating block:", error);
    }
  }, []);

  const updateBlock = useCallback((blockId: string, updates: Partial<LessonBlock>) => {
    // 1) Optimistic local update so inputs stay in sync with keystrokes.
    setBlocks((prev) =>
      prev.map((b) => (b.id === blockId ? { ...b, ...updates } : b))
    );
    // 2) Queue debounced persistence.
    const prevPending = pendingUpdatesRef.current.get(blockId) || {};
    pendingUpdatesRef.current.set(blockId, { ...prevPending, ...updates });
    const existing = updateTimersRef.current.get(blockId);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      updateTimersRef.current.delete(blockId);
      flushBlockUpdate(blockId);
    }, 400);
    updateTimersRef.current.set(blockId, timer);
  }, [flushBlockUpdate]);

  // Flush any pending writes on unmount so nothing is lost.
  useEffect(() => {
    return () => {
      updateTimersRef.current.forEach((t) => window.clearTimeout(t));
      updateTimersRef.current.clear();
      pendingUpdatesRef.current.forEach((_, id) => flushBlockUpdate(id));
    };
  }, [flushBlockUpdate]);


  const deleteBlock = async (blockId: string) => {
    try {
      const { error } = await supabase
        .from("lesson_blocks")
        .delete()
        .eq("id", blockId);

      if (error) throw error;

      setBlocks((prev) => prev.filter((b) => b.id !== blockId));
      toast({ title: "Блок удалён" });
    } catch (error) {
      console.error("Error deleting block:", error);
    }
  };

  const clearAllBlocks = async () => {
    if (blocks.length === 0) return;
    
    try {
      const { error } = await supabase
        .from("lesson_blocks")
        .delete()
        .eq("lesson_id", lessonId);

      if (error) throw error;

      setBlocks([]);
      toast({ title: "Все блоки удалены" });
    } catch (error) {
      console.error("Error clearing blocks:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось очистить блоки",
        variant: "destructive",
      });
    }
  };

  const handleReorder = async (newOrder: LessonBlock[]) => {
    setBlocks(newOrder);
    
    // Update order_index for all blocks
    try {
      await Promise.all(
        newOrder.map((block, index) =>
          supabase
            .from("lesson_blocks")
            .update({ order_index: index })
            .eq("id", block.id)
        )
      );
    } catch (error) {
      console.error("Error reordering blocks:", error);
    }
  };

  const handleFileUpload = async (blockId: string, file: File) => {
    if (!user) return;
    
    setUploadingBlockId(blockId);
    
    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${user.id}/${lessonId}/${blockId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("lesson-materials")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("lesson-materials")
        .getPublicUrl(filePath);

      await updateBlock(blockId, {
        file_url: publicUrl,
        file_name: file.name,
      });

      toast({ title: "Файл загружен" });
    } catch (error) {
      console.error("Error uploading file:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось загрузить файл",
        variant: "destructive",
      });
    } finally {
      setUploadingBlockId(null);
    }
  };

  const renderBlockEditor = (block: LessonBlock, idx: number) => {
    const config = blockTypeConfig[block.block_type];
    const Icon = config.icon;
    const settingsObj = (block.settings as Record<string, unknown>) || {};
    const isGrouped = !!settingsObj.groupWithPrevious;
    const canGroup = idx > 0 && block.block_type !== "divider";

    return (
      <Reorder.Item
        key={block.id}
        value={block}
        className={`bg-card rounded-xl border shadow-sm overflow-hidden ${isGrouped ? "border-primary/50 border-l-4" : ""}`}
      >
        {isGrouped && (
          <div className="px-4 pt-2 pb-1 text-[11px] font-medium text-primary flex items-center gap-1">
            <Link2 className="w-3 h-3" />
            Объединён с блоком выше — на одном слайде
          </div>
        )}
        <div className="flex items-start gap-3 p-4">
          {/* Drag handle */}
          <div className="cursor-grab active:cursor-grabbing pt-1">
            <GripVertical className="w-5 h-5 text-muted-foreground" />
          </div>

          {/* Block type icon */}
          <div className={`w-10 h-10 rounded-lg ${config.color} flex items-center justify-center shrink-0`}>
            <Icon className="w-5 h-5 text-white" />
          </div>

          {/* Block content */}
          <div className="flex-1 min-w-0 space-y-3">
            {/* Title input for most blocks */}
            {block.block_type !== "divider" && (
              <Input
                placeholder="Заголовок (необязательно)"
                value={block.title || ""}
                onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                className="font-semibold"
              />
            )}

            {/* Text content */}
            {block.block_type === "text" && (
              <Textarea
                placeholder="Введите текст..."
                value={block.content || ""}
                onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                rows={4}
              />
            )}

            {/* Image upload */}
            {block.block_type === "image" && (
              <div>
                {block.file_url ? (
                  <div className="space-y-2">
                    <div className="rounded-xl border bg-muted/30 overflow-hidden flex items-center justify-center max-h-[22rem]">
                      <SmartImage
                        src={block.file_url}
                        alt={block.title || "Image"}
                        className="w-full flex items-center justify-center"
                        imgClassName="max-h-[22rem] w-auto mx-auto object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground truncate">{block.file_name}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1 h-7 text-destructive hover:text-destructive"
                        onClick={() => updateBlock(block.id, { file_url: null, file_name: null })}
                      >
                        <X className="w-3.5 h-3.5" />
                        Удалить
                      </Button>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-muted-foreground/30 rounded-xl cursor-pointer hover:border-primary/50 transition-colors">
                    {uploadingBlockId === block.id ? (
                      <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                    ) : (
                      <>
                        <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                        <span className="text-sm text-muted-foreground">Загрузить изображение</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(block.id, file);
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            {/* File upload */}
            {block.block_type === "file" && (
              <div>
                {block.file_url ? (
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <FileText className="w-8 h-8 text-primary" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{block.file_name}</p>
                      <a
                        href={block.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline"
                      >
                        Открыть файл
                      </a>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => updateBlock(block.id, { file_url: null, file_name: null })}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-muted-foreground/30 rounded-xl cursor-pointer hover:border-primary/50 transition-colors">
                    {uploadingBlockId === block.id ? (
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                        <span className="text-sm text-muted-foreground">Загрузить файл (PDF, DOC...)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(block.id, file);
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            {/* Audio block */}
            {block.block_type === "audio" && (
              <div>
                {block.file_url ? (
                  <div className="space-y-2 p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Music className="w-6 h-6 text-primary shrink-0" />
                      <p className="font-medium truncate flex-1">{block.file_name}</p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => updateBlock(block.id, { file_url: null, file_name: null })}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    <audio controls preload="metadata" src={block.file_url} className="w-full" />
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-muted-foreground/30 rounded-xl cursor-pointer hover:border-primary/50 transition-colors">
                    {uploadingBlockId === block.id ? (
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    ) : (
                      <>
                        <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                        <span className="text-sm text-muted-foreground">Загрузить аудио (MP3, WAV, M4A...)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 25 * 1024 * 1024) {
                          toast({ title: "Файл слишком большой", description: "Максимум 25 МБ", variant: "destructive" });
                          return;
                        }
                        handleFileUpload(block.id, file);
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            {/* Video URL */}
            {block.block_type === "video_url" && (

              <div className="space-y-2">
                <Input
                  placeholder="Вставьте ссылку на YouTube видео"
                  value={block.content || ""}
                  onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                />
                {block.content && getYouTubeId(block.content) && (
                  <div className="aspect-video rounded-lg overflow-hidden bg-black">
                    <iframe
                      src={`https://www.youtube.com/embed/${getYouTubeId(block.content)}`}
                      className="w-full h-full"
                      allowFullScreen
                    />
                  </div>
                )}
              </div>
            )}

            {/* Game block */}
            {block.block_type === "game" && block.game_type && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge className={gameTypeConfig[block.game_type as keyof typeof gameTypeConfig]?.color || "bg-gray-500"}>
                    {(() => {
                      const GameIcon = gameTypeConfig[block.game_type as keyof typeof gameTypeConfig]?.icon || Gamepad2;
                      return <GameIcon className="w-3 h-3 mr-1" />;
                    })()}
                    {gameTypeConfig[block.game_type as keyof typeof gameTypeConfig]?.label || block.game_type}
                  </Badge>
                  <span className="text-sm text-muted-foreground flex-1">
                    Игра на словах урока
                  </span>
                  {["blaster", "match_pairs", "plane", "tictactoe", "puzzle", "soup"].includes(block.game_type) && (
                    <GameShareButton
                      lessonId={lessonId}
                      lessonTitle={lessonTitle}
                      gameType={block.game_type as "blaster" | "match_pairs" | "plane" | "tictactoe" | "puzzle" | "soup"}
                      existingToken={sharedGames.get(block.game_type)?.token}
                      isActive={sharedGames.get(block.game_type)?.isActive || false}
                      onUpdate={fetchSharedGames}
                    />
                  )}
                </div>
                {/* Puzzle image upload */}
                {block.game_type === "puzzle" && (
                  <div className="flex items-center gap-2 mt-2">
                    {(block.settings as Record<string, unknown>)?.puzzleImageUrl ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={(block.settings as Record<string, unknown>).puzzleImageUrl as string}
                          alt="Puzzle"
                          className="w-12 h-12 rounded-lg object-cover border"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => updateBlock(block.id, { settings: { ...((block.settings as Record<string, unknown>) || {}), puzzleImageUrl: null } })}
                        >
                          <X className="w-3 h-3 mr-1" />
                          Убрать
                        </Button>
                      </div>
                    ) : (
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (!user) { toast({ title: "Нужно войти", variant: "destructive" }); return; }
                            try {
                              const squared = await cropToSquareBlob(file, 1024);
                              const path = `${user.id}/puzzle/${block.id}.jpg`;
                              const { error: uploadErr } = await supabase.storage
                                .from("lesson-materials")
                                .upload(path, squared, { upsert: true, contentType: "image/jpeg" });
                              if (uploadErr) { toast({ title: "Ошибка загрузки", description: uploadErr.message, variant: "destructive" }); return; }
                              const { data: urlData } = supabase.storage.from("lesson-materials").getPublicUrl(path);
                              const busted = `${urlData.publicUrl}?t=${Date.now()}`;
                              updateBlock(block.id, { settings: { ...((block.settings as Record<string, unknown>) || {}), puzzleImageUrl: busted } });
                              toast({ title: "Изображение загружено" });
                            } catch (err: any) {
                              toast({ title: "Не удалось обработать изображение", description: err?.message, variant: "destructive" });
                            }
                          }}


                        />
                        <Badge variant="outline" className="cursor-pointer hover:bg-accent">
                          <Upload className="w-3 h-3 mr-1" />
                          Загрузить картинку для пазла
                        </Badge>
                      </label>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Exercise block */}
            {block.block_type === "exercise" && block.game_type && (
              <div className="flex items-center gap-2">
                <Badge className={exerciseTypeConfig[block.game_type as keyof typeof exerciseTypeConfig]?.color || "bg-gray-500"}>
                  {(() => {
                    const ExIcon = exerciseTypeConfig[block.game_type as keyof typeof exerciseTypeConfig]?.icon || PuzzleIcon;
                    return <ExIcon className="w-3 h-3 mr-1" />;
                  })()}
                  {exerciseTypeConfig[block.game_type as keyof typeof exerciseTypeConfig]?.label || block.game_type}
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingExerciseBlock(block)}
                >
                  Настроить
                </Button>
              </div>
            )}

            {/* Wordwall embed */}
            {block.block_type === "wordwall" && (
              <div className="space-y-2">
                <Input
                  placeholder="Вставьте embed-ссылку Wordwall (wordwall.net/embed/...)"
                  value={block.content || ""}
                  onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                />
                {block.content && (
                  <div className="aspect-video rounded-lg overflow-hidden border bg-muted">
                    <iframe
                      src={getWordwallEmbedUrl(block.content)}
                      className="w-full h-full"
                      allowFullScreen
                      allow="fullscreen"
                    />
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Откройте упражнение на wordwall.net → нажмите «More» → «Embed» → скопируйте ссылку из кода (src="..."). Формат: wordwall.net/embed/...
                </p>
              </div>
            )}

            {/* Divider */}
            {block.block_type === "divider" && (
              <div className="h-px bg-border" />
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-1 shrink-0">
            {canGroup && (
              <Button
                variant="ghost"
                size="icon"
                className={`h-8 w-8 ${isGrouped ? "text-primary" : "text-muted-foreground"}`}
                title={isGrouped ? "Отделить от блока выше" : "Объединить с блоком выше на одном слайде"}
                onClick={() =>
                  updateBlock(block.id, {
                    settings: { ...settingsObj, groupWithPrevious: !isGrouped } as Json,
                  })
                }
              >
                {isGrouped ? <Link2Off className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive"
              onClick={() => deleteBlock(block.id)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </Reorder.Item>
    );
  };

  return (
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
            <Sparkles className="w-5 h-5 text-primary" />
            Лаборатория урока: {lessonTitle}
          </SheetTitle>
        </SheetHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Blocks list with reorder */}
            {blocks.length === 0 ? (
              <div className="text-center py-12 bg-muted/30 rounded-2xl">
                <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground mb-4">
                  Добавьте первый блок контента
                </p>
                <Button onClick={() => setShowAddBlock(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Добавить блок
                </Button>
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={blocks}
                onReorder={handleReorder}
                className="space-y-3"
              >
                {blocks.map((block, idx) => renderBlockEditor(block, idx))}
              </Reorder.Group>
            )}

            {/* Add block and Clear all buttons */}
            {blocks.length > 0 && (
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowAddBlock(true)}
                  variant="outline"
                  className="flex-1 border-dashed"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Добавить блок
                </Button>
                <Button
                  onClick={() => setShowClearConfirm(true)}
                  variant="outline"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Очистить всё
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Add Block Dialog */}
        <Dialog open={showAddBlock} onOpenChange={setShowAddBlock}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Добавить блок контента</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 pt-4">
              {(Object.entries(blockTypeConfig) as [LessonBlock["block_type"], typeof blockTypeConfig.text][]).map(
                ([type, config]) => (
                  <motion.button
                    key={type}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={`p-4 rounded-xl ${config.color} text-white text-left transition-shadow hover:shadow-lg`}
                    onClick={() => {
                      if (type === "game") {
                        setShowAddBlock(false);
                        setShowAddGame(true);
                      } else if (type === "exercise") {
                        setShowAddBlock(false);
                        setShowAddExercise(true);
                      } else {
                        addBlock(type);
                      }
                    }}
                  >
                    <config.icon className="w-8 h-8 mb-2" />
                    <h4 className="font-bold">{config.label}</h4>
                  </motion.button>
                )
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Add Game Dialog */}
        <Dialog open={showAddGame} onOpenChange={setShowAddGame}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Выберите игру</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 pt-4">
              {Object.entries(gameTypeConfig).map(([type, config]) => (
                <motion.button
                  key={type}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`p-4 rounded-xl ${config.color} text-white text-left transition-shadow hover:shadow-lg`}
                  onClick={() => addBlock("game", type)}
                >
                  <config.icon className="w-8 h-8 mb-2" />
                  <h4 className="font-bold">{config.label}</h4>
                </motion.button>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Add Exercise Dialog */}
        <Dialog open={showAddExercise} onOpenChange={setShowAddExercise}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Выберите упражнение</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-3 pt-4">
              {Object.entries(exerciseTypeConfig).map(([type, config]) => (
                <motion.button
                  key={type}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`p-4 rounded-xl ${config.color} text-white text-left transition-shadow hover:shadow-lg`}
                  onClick={() => addBlock("exercise", undefined, type)}
                >
                  <config.icon className="w-8 h-8 mb-2" />
                  <h4 className="font-bold">{config.label}</h4>
                </motion.button>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Exercise Editor Dialog */}
        <Dialog open={!!editingExerciseBlock} onOpenChange={() => setEditingExerciseBlock(null)}>
          <DialogContent
            className="max-w-2xl max-h-[80vh] overflow-y-auto"
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>
                Настройка: {editingExerciseBlock?.game_type && exerciseTypeConfig[editingExerciseBlock.game_type as keyof typeof exerciseTypeConfig]?.label}
              </DialogTitle>
            </DialogHeader>
            <Tabs defaultValue="settings" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="settings" className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Настройки
                </TabsTrigger>
                <TabsTrigger value="preview" className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Предпросмотр
                </TabsTrigger>
              </TabsList>

              <TabsContent value="settings" className="space-y-4 mt-4">
                {/* Show available words info */}
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">
                      Доступные слова урока: {words.length}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (editingExerciseBlock?.game_type) {
                            const newSettings = getDefaultExerciseSettings(editingExerciseBlock.game_type);
                            updateBlock(editingExerciseBlock.id, { settings: newSettings });
                            setEditingExerciseBlock({ ...editingExerciseBlock, settings: newSettings });
                            toast({ title: "Данные обновлены из слов урока" });
                          }
                        }}
                      >
                        Заполнить из слов
                      </Button>
                      <Button
                        size="sm"
                        disabled={isGeneratingAI || words.length === 0}
                        onClick={async () => {
                          if (editingExerciseBlock?.game_type) {
                            const currentSettings = (editingExerciseBlock.settings as Record<string, unknown>) || {};
                            const extra: Record<string, unknown> = {};
                            if (editingExerciseBlock.game_type === "word_order") {
                              extra.direction = currentSettings.direction || "target";
                              extra.includeDistractors = !!currentSettings.includeDistractors;
                            }
                            if (editingExerciseBlock.game_type === "dialogue_choice") {
                              const c = Number(currentSettings.count) || 5;
                              extra.count = Math.max(1, Math.min(30, c));
                            }
                            const aiSettings = await generateExerciseWithAI(
                              editingExerciseBlock.game_type,
                              extra,
                            );
                            if (aiSettings) {
                              // Preserve filter settings so editor reflects same choice
                              const merged = { ...aiSettings, ...extra };
                              updateBlock(editingExerciseBlock.id, { settings: merged });
                              setEditingExerciseBlock({ ...editingExerciseBlock, settings: merged });
                            }
                          }
                        }}
                      >
                        {isGeneratingAI ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                            Генерация...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-1" />
                            AI Генерация
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  {words.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {words.slice(0, 10).map((w) => (
                        <Badge key={w.id} variant="secondary" className="text-xs">
                          {w.word}
                        </Badge>
                      ))}
                      {words.length > 10 && (
                        <Badge variant="outline" className="text-xs">
                          +{words.length - 10}
                        </Badge>
                      )}
                    </div>
                  )}
                  {lessonInfo?.description && (
                    <p className="text-xs text-muted-foreground mt-2 line-clamp-2">
                      {lessonInfo.description}
                    </p>
                  )}
                </div>

                {/* Visual Exercise Editor */}
                {editingExerciseBlock?.game_type && (
                  <div className="max-h-[50vh] overflow-y-auto rounded-xl border p-4 bg-card">
                    <ExerciseEditor
                      exerciseType={editingExerciseBlock.game_type}
                      settings={(editingExerciseBlock.settings as Record<string, unknown>) || {}}
                      languageProfileId={languageProfileId}
                      courseId={courseId}
                      lessonId={lessonId}
                      targetLanguage={moduleInfo?.target_language ?? null}
                      onChange={(newSettings) => {
                        updateBlock(editingExerciseBlock.id, { settings: newSettings as Json });
                        setEditingExerciseBlock({ ...editingExerciseBlock, settings: newSettings as Json });
                      }}
                    />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="preview" className="mt-4">
                <div className="border rounded-xl p-4 bg-background min-h-[300px]">
                  <div className="mb-3 pb-3 border-b flex items-center justify-between">
                    <h4 className="font-medium text-sm text-muted-foreground">
                      Предпросмотр упражнения
                    </h4>
                    <Badge variant="secondary">
                      {editingExerciseBlock?.game_type && 
                        exerciseTypeConfig[editingExerciseBlock.game_type as keyof typeof exerciseTypeConfig]?.label}
                    </Badge>
                  </div>
                  
                  {/* Render exercise preview based on type */}
                  {editingExerciseBlock?.game_type === "fill_blanks" && (
                    <FillBlanksExercise 
                      settings={(editingExerciseBlock.settings as { sentences: Array<{ text: string; answer: string; hint?: string }> }) || { sentences: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "sorting" && (
                    <SortingExercise 
                      settings={(editingExerciseBlock.settings as { items: Array<{ id: string; text: string; category: string }>; categories: string[]; instruction?: string }) || { items: [], categories: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "match_arrows" && (
                    <MatchArrowsExercise 
                      settings={(editingExerciseBlock.settings as { pairs: Array<{ left: string; right: string }> }) || { pairs: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "translation" && (
                    <TranslationExercise 
                      settings={(editingExerciseBlock.settings as { sentences: Array<{ source: string; target: string }>; sourceLang?: string; targetLang?: string }) || { sentences: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "missing_letters" && (
                    <MissingLettersExercise 
                      settings={(editingExerciseBlock.settings as { words: Array<{ word: string; translation: string }>; hidePercentage?: number }) || { words: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "word_order" && (
                    <WordOrderExercise 
                      settings={(editingExerciseBlock.settings as { sentences: Array<{ correctOrder: string[]; translation: string }> }) || { sentences: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "flashcards" && (
                    <FlashcardsExercise 
                      settings={(editingExerciseBlock.settings as { cards: Array<{ word: string; translation: string; hint?: string }> }) || { cards: [] }}
                    />
                  )}
                  
                  {editingExerciseBlock?.game_type === "quiz" && (
                    <QuizExercise 
                      settings={(editingExerciseBlock.settings as { questions: Array<{ question: string; options: string[]; correct: string }> }) || { questions: [] }}
                    />
                  )}

                  {editingExerciseBlock?.game_type === "dialogue_choice" && (
                    <DialogueChoiceExercise
                      settings={(editingExerciseBlock.settings as any) || { items: [] }}
                    />
                  )}
                </div>
              </TabsContent>
            </Tabs>
              
            <div className="flex gap-2 pt-4 border-t">
              <Button onClick={() => setEditingExerciseBlock(null)}>Сохранить и закрыть</Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Clear All Confirmation Dialog */}
        <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Очистить все блоки?</AlertDialogTitle>
              <AlertDialogDescription>
                Это действие удалит все {blocks.length} блоков урока. Отменить это действие будет невозможно.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Отмена</AlertDialogCancel>
              <AlertDialogAction
                onClick={clearAllBlocks}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Удалить всё
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  );
}

// Helper function to extract YouTube video ID
function getYouTubeId(url: string): string | null {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

// Helper function to prepare Wordwall URL for embedding
function getWordwallEmbedUrl(input: string): string {
  if (!input) return input;
  let url = input.trim();
  const srcMatch = url.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  if (srcMatch) url = srcMatch[1];
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const u = new URL(url);
    if (/(^|\.)wordwall\.net$/i.test(u.hostname)) {
      const m = u.pathname.match(/^\/(?:[a-z]{2}\/)?(?:resource|play)\/(\d+)/i);
      if (m) return `https://wordwall.net/embed/${m[1]}`;
    }
  } catch {
    // ignore
  }
  return url;
}
