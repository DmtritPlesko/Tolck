import { useState, useEffect } from "react";
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from "@hello-pangea/dnd";

import {
  BookOpen,
  GripVertical,
  FolderOpen,
  Save,
  Loader2,
  Volume2,
  Undo2,
  Wand2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useTTS } from "@/hooks/useTTS";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";
import { cn } from "@/lib/utils";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  difficulty: string | null;
  lesson_id: string | null;
}

interface Lesson {
  id: string;
  title: string;
  order_index: number;
}

interface WordsDistributionProps {
  courseId?: string;  // Now module_id
  words: Word[];
  lessons: Lesson[];
  onUpdate: () => void;
  targetLanguage?: string;
}

const difficultyColors: Record<string, string> = {
  A1: "bg-green/20 text-green border-green/30",
  A2: "bg-green/30 text-green border-green/40",
  B1: "bg-secondary/20 text-secondary border-secondary/30",
  B2: "bg-secondary/30 text-secondary border-secondary/40",
  C1: "bg-accent/20 text-accent border-accent/30",
  C2: "bg-accent/30 text-accent border-accent/40",
};

// Difficulty order for sorting (lower = easier)
const difficultyOrder: Record<string, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
  C2: 6,
};

const UNASSIGNED_ID = "unassigned";

export function WordsDistribution({
  courseId,
  words,
  lessons,
  onUpdate,
  targetLanguage = "unknown",
}: WordsDistributionProps) {
  const { toast } = useToast();
  const { speak, showUnavailable, setShowUnavailable } = useTTS();

  // Group words by lesson_id
  const [wordsByLesson, setWordsByLesson] = useState<Record<string, Word[]>>({});
  const [pendingChanges, setPendingChanges] = useState<Map<string, string | null>>(new Map());
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    // Group words by lesson
    const grouped: Record<string, Word[]> = { [UNASSIGNED_ID]: [] };
    lessons.forEach((lesson) => {
      grouped[lesson.id] = [];
    });

    words.forEach((word) => {
      const lessonId = word.lesson_id || UNASSIGNED_ID;
      if (grouped[lessonId]) {
        grouped[lessonId].push(word);
      } else {
        grouped[UNASSIGNED_ID].push(word);
      }
    });

    setWordsByLesson(grouped);
    setPendingChanges(new Map());
  }, [words, lessons]);

  const handleDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;

    if (!destination) return;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }

    const sourceId = source.droppableId;
    const destId = destination.droppableId;

    // Find the word being moved
    const word = words.find((w) => w.id === draggableId);
    if (!word) return;

    // Update local state
    setWordsByLesson((prev) => {
      const newState = { ...prev };

      // Remove from source
      newState[sourceId] = newState[sourceId].filter((w) => w.id !== draggableId);

      // Add to destination
      const wordToMove = { ...word, lesson_id: destId === UNASSIGNED_ID ? null : destId };
      newState[destId] = [...newState[destId]];
      newState[destId].splice(destination.index, 0, wordToMove);

      return newState;
    });

    // Track pending changes
    setPendingChanges((prev) => {
      const next = new Map(prev);
      next.set(draggableId, destId === UNASSIGNED_ID ? null : destId);
      return next;
    });
  };

  const saveChanges = async () => {
    if (pendingChanges.size === 0) return;

    setIsSaving(true);
    try {
      // Group updates by lesson_id for efficiency
      const updatesByLesson = new Map<string | null, string[]>();

      pendingChanges.forEach((lessonId, wordId) => {
        const key = lessonId ?? "null";
        if (!updatesByLesson.has(key)) {
          updatesByLesson.set(key, []);
        }
        updatesByLesson.get(key)!.push(wordId);
      });

      // Execute batch updates
      const updates = Array.from(updatesByLesson.entries()).map(([lessonId, wordIds]) =>
        supabase
          .from("words")
          .update({ lesson_id: lessonId === "null" ? null : lessonId })
          .in("id", wordIds)
      );

      await Promise.all(updates);

      toast({
        title: "Сохранено!",
        description: `Перемещено слов: ${pendingChanges.size}`,
      });

      setPendingChanges(new Map());
      onUpdate();
    } catch (error) {
      console.error("Error saving changes:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось сохранить изменения",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const resetChanges = () => {
    // Reset to original state
    const grouped: Record<string, Word[]> = { [UNASSIGNED_ID]: [] };
    lessons.forEach((lesson) => {
      grouped[lesson.id] = [];
    });

    words.forEach((word) => {
      const lessonId = word.lesson_id || UNASSIGNED_ID;
      if (grouped[lessonId]) {
        grouped[lessonId].push(word);
      } else {
        grouped[UNASSIGNED_ID].push(word);
      }
    });

    setWordsByLesson(grouped);
    setPendingChanges(new Map());
  };

  // Auto-distribute words by difficulty level
  const autoDistributeByDifficulty = () => {
    if (lessons.length === 0 || words.length === 0) return;

    // Sort words by difficulty (easiest first)
    const sortedWords = [...words].sort((a, b) => {
      const diffA = difficultyOrder[a.difficulty || "A1"] || 1;
      const diffB = difficultyOrder[b.difficulty || "A1"] || 1;
      return diffA - diffB;
    });

    // Sort lessons by order_index
    const orderedLessons = [...lessons].sort((a, b) => a.order_index - b.order_index);

    // Calculate words per lesson
    const wordsPerLesson = Math.ceil(sortedWords.length / orderedLessons.length);

    // Create new distribution
    const newWordsByLesson: Record<string, Word[]> = { [UNASSIGNED_ID]: [] };
    orderedLessons.forEach((lesson) => {
      newWordsByLesson[lesson.id] = [];
    });

    // Distribute words
    const newPendingChanges = new Map<string, string | null>();

    sortedWords.forEach((word, index) => {
      const lessonIndex = Math.min(
        Math.floor(index / wordsPerLesson),
        orderedLessons.length - 1
      );
      const targetLessonId = orderedLessons[lessonIndex].id;

      // Add word to new lesson
      newWordsByLesson[targetLessonId].push({
        ...word,
        lesson_id: targetLessonId,
      });

      // Track change only if lesson changed
      if (word.lesson_id !== targetLessonId) {
        newPendingChanges.set(word.id, targetLessonId);
      }
    });

    setWordsByLesson(newWordsByLesson);
    setPendingChanges(newPendingChanges);

    if (newPendingChanges.size > 0) {
      toast({
        title: "Авто-распределение выполнено",
        description: `Распределено ${sortedWords.length} слов по ${orderedLessons.length} урокам. Нажмите "Сохранить" для применения.`,
      });
    } else {
      toast({
        title: "Без изменений",
        description: "Слова уже оптимально распределены",
      });
    }
  };

  const sortedLessons = [...lessons].sort((a, b) => a.order_index - b.order_index);

  return (
    <>
    <div className="space-y-4">
      {/* Header with actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold">Распределение слов по урокам</h3>
          <p className="text-sm text-muted-foreground">
            Перетащите слова между колонками или используйте авто-распределение
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Auto-distribute button */}
          <Button
            variant="outline"
            onClick={autoDistributeByDifficulty}
            disabled={isSaving || words.length === 0}
            className="bg-gradient-to-r from-primary/10 to-secondary/10 hover:from-primary/20 hover:to-secondary/20 border-primary/30"
          >
            <Wand2 className="w-4 h-4 mr-2" />
            Авто-распределение
            <Sparkles className="w-3 h-3 ml-1 text-secondary" />
          </Button>

          {pendingChanges.size > 0 && (
            <>
              <Button variant="outline" onClick={resetChanges} disabled={isSaving}>
                <Undo2 className="w-4 h-4 mr-2" />
                Отменить
              </Button>
              <Button onClick={saveChanges} disabled={isSaving} className="bg-green text-white">
                {isSaving ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                Сохранить ({pendingChanges.size})
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Info about auto-distribution */}
      <div className="bg-muted/50 rounded-xl p-4 border border-muted-foreground/10">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <div className="text-sm">
            <p className="font-medium mb-1">Как работает авто-распределение:</p>
            <ul className="text-muted-foreground space-y-1">
              <li>• <span className="text-green font-medium">A1-A2</span> → начальные уроки (простые слова)</li>
              <li>• <span className="text-secondary font-medium">B1-B2</span> → средние уроки</li>
              <li>• <span className="text-accent font-medium">C1-C2</span> → продвинутые уроки (сложные слова)</li>
            </ul>
          </div>
        </div>
      </div>

      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {/* Unassigned words column */}
          <Droppable droppableId={UNASSIGNED_ID}>
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={cn(
                  "bg-muted/30 rounded-2xl p-4 min-h-[300px] transition-colors border-2 border-dashed",
                  snapshot.isDraggingOver
                    ? "border-primary bg-primary/10"
                    : "border-muted-foreground/20"
                )}
              >
                <div className="flex items-center gap-2 mb-4">
                  <FolderOpen className="w-5 h-5 text-muted-foreground" />
                  <h4 className="font-bold">Без урока</h4>
                  <Badge variant="secondary">
                    {wordsByLesson[UNASSIGNED_ID]?.length || 0}
                  </Badge>
                </div>

                <div className="space-y-2">
                  {wordsByLesson[UNASSIGNED_ID]?.map((word, index) => (
                    <Draggable key={word.id} draggableId={word.id} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className={cn(
                            "bg-card rounded-xl p-3 shadow-sm border transition-all",
                            snapshot.isDragging
                              ? "shadow-lg ring-2 ring-primary"
                              : "hover:shadow-md",
                            pendingChanges.has(word.id) && "ring-2 ring-secondary"
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <GripVertical className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="font-medium truncate">{word.word}</span>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5 flex-shrink-0"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    speak(word.word, targetLanguage);
                                  }}
                                >
                                  <Volume2 className="w-3 h-3" />
                                </Button>
                              </div>
                              <span className="text-sm text-muted-foreground truncate block">
                                {word.translation}
                              </span>
                            </div>
                            <Badge
                              variant="outline"
                              className={cn(
                                "text-xs flex-shrink-0",
                                difficultyColors[word.difficulty || "A1"]
                              )}
                            >
                              {word.difficulty || "A1"}
                            </Badge>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>

                {(!wordsByLesson[UNASSIGNED_ID] ||
                  wordsByLesson[UNASSIGNED_ID].length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    <p className="text-sm">Перетащите сюда слова без урока</p>
                  </div>
                )}
              </div>
            )}
          </Droppable>

          {/* Lesson columns */}
          {sortedLessons.map((lesson) => (
            <Droppable key={lesson.id} droppableId={lesson.id}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={cn(
                    "bg-muted/30 rounded-2xl p-4 min-h-[300px] transition-colors border-2 border-dashed",
                    snapshot.isDraggingOver
                      ? "border-primary bg-primary/10"
                      : "border-muted-foreground/20"
                  )}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <BookOpen className="w-5 h-5 text-primary" />
                    <h4 className="font-bold truncate flex-1">{lesson.title}</h4>
                    <Badge variant="secondary">
                      {wordsByLesson[lesson.id]?.length || 0}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    {wordsByLesson[lesson.id]?.map((word, index) => (
                      <Draggable key={word.id} draggableId={word.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={cn(
                              "bg-card rounded-xl p-3 shadow-sm border transition-all",
                              snapshot.isDragging
                                ? "shadow-lg ring-2 ring-primary"
                                : "hover:shadow-md",
                              pendingChanges.has(word.id) && "ring-2 ring-secondary"
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <GripVertical className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1">
                                  <span className="font-medium truncate">{word.word}</span>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-5 w-5 flex-shrink-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      speak(word.word, targetLanguage);
                                    }}
                                  >
                                    <Volume2 className="w-3 h-3" />
                                  </Button>
                                </div>
                                <span className="text-sm text-muted-foreground truncate block">
                                  {word.translation}
                                </span>
                              </div>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-xs flex-shrink-0",
                                  difficultyColors[word.difficulty || "A1"]
                                )}
                              >
                                {word.difficulty || "A1"}
                              </Badge>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>

                  {(!wordsByLesson[lesson.id] ||
                    wordsByLesson[lesson.id].length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">
                      <p className="text-sm">Перетащите слова сюда</p>
                    </div>
                  )}
                </div>
              )}
            </Droppable>
          ))}
        </div>
      </DragDropContext>
    </div>
    <TTSUnavailableDialog open={showUnavailable} onOpenChange={setShowUnavailable} />
    </>
  );
}
