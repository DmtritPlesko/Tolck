import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { BookOpen, Users, Clock, ChevronRight, RefreshCw, Loader2, Upload, ImageIcon, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CourseQuiz } from "./CourseQuiz";
import { ExerciseGenerator } from "./ExerciseGenerator";
import { BlasterGame } from "./BlasterGame";
import { MatchPairsGame } from "./MatchPairsGame";
import { PlaneGame } from "./PlaneGame";
import { MiniCourseGenerator } from "./MiniCourseGenerator";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  example_sentence: string | null;
  difficulty: string | null;
  lesson_id: string | null;
}

// This component now displays a Module (formerly Course)
interface ModuleCardProps {
  id: string;
  title: string;
  description?: string;
  difficulty?: string;
  wordCount: number;
  lessonCount: number;
  coverImage?: string;
  isPublic?: boolean;
  words?: Word[];
  targetLanguage?: string;
  languageProfileId?: string | null;
  onClick?: () => void;
  onCoverUpdate?: (newCoverUrl: string) => void;
}

const difficultyColors: Record<string, string> = {
  A1: "bg-green-500",
  A2: "bg-lime-500",
  B1: "bg-yellow-500",
  B2: "bg-orange-500",
  C1: "bg-red-500",
  C2: "bg-purple-500",
};

// Keep the export name for backward compatibility
export const CourseCard = ({
  id,
  title,
  description,
  difficulty = "A1",
  wordCount,
  lessonCount,
  coverImage,
  isPublic,
  words = [],
  targetLanguage = "en",
  languageProfileId,
  onClick,
  onCoverUpdate,
}: ModuleCardProps) => {
  const { toast } = useToast();
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [currentCover, setCurrentCover] = useState(coverImage);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const regenerateCover = async () => {
    if (words.length === 0) {
      toast({
        title: "Нет слов",
        description: "Добавьте слова в модуль для генерации обложки",
        variant: "destructive",
      });
      return;
    }

    setIsRegenerating(true);
    
    try {
      toast({
        title: "Генерируем обложку... 🎨",
        description: "Это займёт несколько секунд",
      });

      const { data, error } = await supabase.functions.invoke("generate-cover", {
        body: {
          language: targetLanguage,
          languageName: title,
          topic: description || title,
          words: words.slice(0, 10).map((w) => ({ word: w.word, translation: w.translation })),
        },
      });

      if (error) throw error;

      if (data?.imageUrl) {
        // Update module (not course)
        const { error: updateError } = await supabase
          .from("modules")
          .update({ cover_image_url: data.imageUrl })
          .eq("id", id);

        if (updateError) throw updateError;

        setCurrentCover(data.imageUrl);
        onCoverUpdate?.(data.imageUrl);
        
        toast({
          title: "Готово! 🎉",
          description: "Новая обложка установлена",
        });
      }
    } catch (error) {
      console.error("Cover regeneration error:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось сгенерировать обложку",
        variant: "destructive",
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Неверный формат",
        description: "Пожалуйста, выберите изображение",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Файл слишком большой",
        description: "Максимальный размер файла — 5 МБ",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${id}-${Date.now()}.${fileExt}`;
      const filePath = `covers/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("course-covers")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("course-covers")
        .getPublicUrl(filePath);

      const publicUrl = urlData.publicUrl;

      // Update module (not course)
      const { error: updateError } = await supabase
        .from("modules")
        .update({ cover_image_url: publicUrl })
        .eq("id", id);

      if (updateError) throw updateError;

      setCurrentCover(publicUrl);
      onCoverUpdate?.(publicUrl);

      toast({
        title: "Готово! 🎉",
        description: "Обложка загружена",
      });
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Ошибка загрузки",
        description: "Не удалось загрузить изображение",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDropdownClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const isLoading = isRegenerating || isUploading;

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -4 }}
      className="card-kid p-0 overflow-hidden group"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      <div 
        className="relative aspect-square bg-gradient-to-br from-primary/20 via-secondary/10 to-accent/20 cursor-pointer overflow-hidden rounded-t-xl"
        onClick={onClick}
      >
        {currentCover ? (
          <img
            src={currentCover}
            alt={title}
            className="w-full h-full object-cover object-center"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-12 h-12 text-primary/50" />
          </div>
        )}
        
        <Button
          variant="secondary"
          size="sm"
          className="absolute bottom-2 right-2 h-8 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
          onClick={(e) => {
            e.stopPropagation();
            setIsEditOpen(true);
          }}
          disabled={isLoading}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
          ) : (
            <Pencil className="w-4 h-4 mr-1" />
          )}
          Редактировать
        </Button>
        
        
        {isPublic && (
          <Badge
            variant="secondary"
            className="absolute top-3 right-3"
          >
            <Users className="w-3 h-3 mr-1" />
            Публичный
          </Badge>
        )}
      </div>

      <div className="p-4 pb-10 relative">
        <div className="cursor-pointer" onClick={onClick}>
          <h3 className="font-bold text-lg mb-1 group-hover:text-primary transition-colors">
            {title}
          </h3>
          
          {description && (
            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
              {description}
            </p>
          )}
        </div>

        {/* Bottom stats row */}
        <div className="absolute bottom-2 left-4 right-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              {wordCount} слов
            </span>
            <span className="text-muted-foreground/40">·</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {lessonCount} уроков
            </span>
          </div>

          <Badge
            className={cn(
              "text-white border-0",
              difficultyColors[difficulty]
            )}
          >
            {difficulty}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
          <CourseQuiz 
            courseId={id} 
            courseTitle={title} 
            wordCount={wordCount}
            targetLanguage={targetLanguage}
          />
          <BlasterGame
            courseId={id}
            courseTitle={title}
            words={words}
          />
          <MatchPairsGame
            courseId={id}
            courseTitle={title}
            words={words}
          />
          <PlaneGame
            courseId={id}
            courseTitle={title}
            words={words}
          />
          <ExerciseGenerator 
            words={words} 
            courseTitle={title}
            courseId={id}
            languageProfileId={languageProfileId}
            compact 
          />
          <MiniCourseGenerator
            courseId={id}
            courseTitle={title}
            words={words}
            languageProfileId={languageProfileId}
            defaultLevel={difficulty}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={onClick}
            className="ml-auto text-muted-foreground hover:text-primary"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Обложка модуля</DialogTitle>
            <DialogDescription>
              Загрузите своё изображение или сгенерируйте новое с помощью ИИ.
            </DialogDescription>
          </DialogHeader>

          <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-gradient-to-br from-primary/20 via-secondary/10 to-accent/20">
            {currentCover ? (
              <img
                src={currentCover}
                alt={title}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ImageIcon className="w-12 h-12 text-primary/50" />
              </div>
            )}
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
            >
              <Upload className="w-4 h-4 mr-2" />
              Загрузить изображение
            </Button>
            <Button
              className="flex-1"
              onClick={regenerateCover}
              disabled={isLoading || words.length === 0}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Сгенерировать
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};
