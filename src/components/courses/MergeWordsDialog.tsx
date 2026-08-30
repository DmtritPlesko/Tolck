import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Loader2, Check, Merge, BookOpen, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

// This component now works with modules
interface Module {
  id: string;
  title: string;
  word_count?: number;
}

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  example_sentence: string | null;
  example_translation: string | null;
  difficulty: string | null;
  module_id: string;
}

interface MergeWordsDialogProps {
  userId: string;
  courses: Module[];  // Actually modules now
  onMergeComplete: () => void;
}

export const MergeWordsDialog = ({ userId, courses, onMergeComplete }: MergeWordsDialogProps) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"select" | "preview" | "target">("select");
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [selectedWordIds, setSelectedWordIds] = useState<Set<string>>(new Set());
  const [targetCourseId, setTargetCourseId] = useState<string>("");
  const [newCourseName, setNewCourseName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isMerging, setIsMerging] = useState(false);

  const toggleCourse = (courseId: string) => {
    setSelectedCourseIds(prev => 
      prev.includes(courseId) 
        ? prev.filter(id => id !== courseId)
        : [...prev, courseId]
    );
  };

  const loadWords = async () => {
    if (selectedCourseIds.length === 0) return;

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("words")
        .select("*")
        .in("module_id", selectedCourseIds);

      if (error) throw error;

      // Remove duplicates by word text
      const uniqueWords = new Map<string, Word>();
      (data || []).forEach(word => {
        const key = word.word.toLowerCase().trim();
        if (!uniqueWords.has(key)) {
          uniqueWords.set(key, word);
        }
      });

      const wordsList = Array.from(uniqueWords.values());
      setWords(wordsList);
      setSelectedWordIds(new Set(wordsList.map(w => w.id)));
      setStep("preview");
    } catch (error) {
      console.error("Error loading words:", error);
      toast({ title: "Ошибка", description: "Не удалось загрузить слова", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleWord = (wordId: string) => {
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

  const selectAll = () => {
    setSelectedWordIds(new Set(words.map(w => w.id)));
  };

  const deselectAll = () => {
    setSelectedWordIds(new Set());
  };

  const mergeWords = async () => {
    if (selectedWordIds.size === 0) {
      toast({ title: "Выберите слова", variant: "destructive" });
      return;
    }

    setIsMerging(true);
    try {
      let targetId = targetCourseId;

      // Create new module if needed
      if (targetCourseId === "new" && newCourseName.trim()) {
        const { data: newModule, error: moduleError } = await supabase
          .from("modules")
          .insert({
            title: newCourseName.trim(),
            owner_id: userId,
            target_language: "en",
          })
          .select()
          .single();

        if (moduleError) throw moduleError;
        targetId = newModule.id;
      }

      if (!targetId || targetId === "new") {
        toast({ title: "Выберите курс или создайте новый", variant: "destructive" });
        setIsMerging(false);
        return;
      }

      // Get selected words
      const wordsToMerge = words.filter(w => selectedWordIds.has(w.id));

      // Check for existing words in target module
      const { data: existingWords } = await supabase
        .from("words")
        .select("word")
        .eq("module_id", targetId);

      const existingWordSet = new Set((existingWords || []).map(w => w.word.toLowerCase().trim()));

      // Filter out words that already exist in target
      const newWords = wordsToMerge.filter(w => !existingWordSet.has(w.word.toLowerCase().trim()));

      if (newWords.length === 0) {
        toast({ title: "Все выбранные слова уже есть в курсе" });
        setIsMerging(false);
        return;
      }

      // Insert new words
      const { error: insertError } = await supabase.from("words").insert(
        newWords.map(w => ({
          course_id: targetId,
          word: w.word,
          translation: w.translation,
          transcription: w.transcription,
          example_sentence: w.example_sentence,
          example_translation: w.example_translation,
          difficulty: w.difficulty as "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | null,
        }))
      );

      if (insertError) throw insertError;

      toast({
        title: "Слова объединены! 🎉",
        description: `Добавлено ${newWords.length} слов в курс`,
      });

      // Reset and close
      setOpen(false);
      setStep("select");
      setSelectedCourseIds([]);
      setWords([]);
      setSelectedWordIds(new Set());
      setTargetCourseId("");
      setNewCourseName("");
      onMergeComplete();
    } catch (error) {
      console.error("Error merging words:", error);
      toast({ title: "Ошибка", description: "Не удалось объединить слова", variant: "destructive" });
    } finally {
      setIsMerging(false);
    }
  };

  const getCourseTitle = (courseId: string) => 
    courses.find(c => c.id === courseId)?.title || "";

  return (
    <Dialog open={open} onOpenChange={(o) => {
      setOpen(o);
      if (!o) {
        setStep("select");
        setSelectedCourseIds([]);
        setWords([]);
        setSelectedWordIds(new Set());
      }
    }}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="gap-2 bg-white/10 text-white border-white/30 hover:bg-white/20"
        >
          <Merge className="w-4 h-4" />
          Объединить слова
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Merge className="w-5 h-5" />
            Объединение слов из курсов
          </DialogTitle>
        </DialogHeader>

        {/* Progress indicator */}
        <div className="flex items-center gap-2 pb-4 border-b">
          <Badge variant={step === "select" ? "default" : "secondary"}>1. Выбор курсов</Badge>
          <ArrowRight className="w-4 h-4 text-muted-foreground" />
          <Badge variant={step === "preview" ? "default" : "secondary"}>2. Выбор слов</Badge>
          <ArrowRight className="w-4 h-4 text-muted-foreground" />
          <Badge variant={step === "target" ? "default" : "secondary"}>3. Целевой курс</Badge>
        </div>

        <div className="flex-1 overflow-hidden">
          {/* Step 1: Select courses */}
          {step === "select" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Выберите курсы, из которых хотите объединить слова:
              </p>
              <ScrollArea className="h-[350px]">
                <div className="space-y-2 pr-4">
                  {courses.map(course => (
                    <div
                      key={course.id}
                      onClick={() => toggleCourse(course.id)}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all",
                        selectedCourseIds.includes(course.id)
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50"
                      )}
                    >
                      <Checkbox checked={selectedCourseIds.includes(course.id)} />
                      <BookOpen className="w-5 h-5 text-primary" />
                      <div className="flex-1">
                        <p className="font-medium">{course.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {course.word_count || 0} слов
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              <Button
                onClick={loadWords}
                disabled={selectedCourseIds.length === 0 || isLoading}
                className="w-full"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>Далее ({selectedCourseIds.length} курсов)</>
                )}
              </Button>
            </div>
          )}

          {/* Step 2: Preview & select words */}
          {step === "preview" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Найдено {words.length} уникальных слов (выбрано {selectedWordIds.size})
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={selectAll}>
                    Выбрать все
                  </Button>
                  <Button variant="outline" size="sm" onClick={deselectAll}>
                    Снять все
                  </Button>
                </div>
              </div>

              <ScrollArea className="h-[300px]">
                <div className="grid grid-cols-2 gap-2 pr-4">
                  {words.map(word => (
                    <div
                      key={word.id}
                      onClick={() => toggleWord(word.id)}
                      className={cn(
                        "flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-all text-sm",
                        selectedWordIds.has(word.id)
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50"
                      )}
                    >
                      <Checkbox checked={selectedWordIds.has(word.id)} />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{word.word}</p>
                        <p className="text-xs text-muted-foreground truncate">{word.translation}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep("select")} className="flex-1">
                  Назад
                </Button>
                <Button 
                  onClick={() => setStep("target")} 
                  disabled={selectedWordIds.size === 0}
                  className="flex-1"
                >
                  Далее ({selectedWordIds.size} слов)
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Select target course */}
          {step === "target" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Выберите курс, в который добавить {selectedWordIds.size} слов:
              </p>

              <div className="space-y-3">
                <Select value={targetCourseId} onValueChange={setTargetCourseId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите курс..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">✨ Создать новый курс</SelectItem>
                    {courses
                      .filter(c => !selectedCourseIds.includes(c.id))
                      .map(course => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.title}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>

                {targetCourseId === "new" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="space-y-2"
                  >
                    <Label>Название нового курса</Label>
                    <Input
                      value={newCourseName}
                      onChange={(e) => setNewCourseName(e.target.value)}
                      placeholder="Объединённый курс"
                    />
                  </motion.div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <Button variant="outline" onClick={() => setStep("preview")} className="flex-1">
                  Назад
                </Button>
                <Button 
                  onClick={mergeWords}
                  disabled={isMerging || (!targetCourseId || (targetCourseId === "new" && !newCourseName.trim()))}
                  className="flex-1 bg-primary text-white"
                >
                  {isMerging ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Объединить
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
