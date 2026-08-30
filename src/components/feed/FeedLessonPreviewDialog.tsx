import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  FileText,
  Gamepad2,
  Image as ImageIcon,
  Loader2,
  Minus,
  Music,
  PuzzleIcon,
  Type,
  Video,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { feedService } from "@/services/feedService";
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
} from "@/components/courses/exercises";

interface PreviewBlock {
  id: string;
  block_type: string;
  title: string | null;
  content: string | null;
  file_url: string | null;
  file_name: string | null;
  game_type: string | null;
  order_index: number;
  settings: Record<string, unknown> | null;
}

interface Props {
  postId: string;
  lessonId: string | null;
  lessonTitle?: string;
  onClose: () => void;
}

const blockTypeLabels: Record<string, string> = {
  text: "Материал",
  image: "Изображение",
  file: "Файл",
  audio: "Аудио",
  video_url: "Видео",
  game: "Игра",
  exercise: "Упражнение",
  divider: "Раздел",
};

function getYouTubeId(url: string): string | null {
  const regex =
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

const noop = () => {};

/**
 * Read-only lesson preview for the feed. Renders lesson blocks exactly like the
 * real player, but every interactive surface is disabled: no answers can be
 * entered, no games can be played.
 */
export function FeedLessonPreviewDialog({ postId, lessonId, lessonTitle, onClose }: Props) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(lessonTitle || "Урок");
  const [blocks, setBlocks] = useState<PreviewBlock[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!lessonId) return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setCurrentIndex(0);
    feedService
      .getLessonPreview(postId, lessonId)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          setError("Урок не найден");
          return;
        }
        setTitle(data.lesson_title || "Урок");
        setBlocks((data.blocks || []) as PreviewBlock[]);
      })
      .catch((e) => {
        console.error("Lesson preview error:", e);
        if (!cancelled) setError("Не удалось загрузить содержимое урока");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [postId, lessonId]);

  const slides = useMemo<PreviewBlock[][]>(() => {
    const result: PreviewBlock[][] = [];
    blocks.forEach((b, i) => {
      const grouped = !!(b.settings as Record<string, unknown> | null)?.groupWithPrevious;
      if (i === 0 || !grouped || result.length === 0) result.push([b]);
      else result[result.length - 1].push(b);
    });
    return result;
  }, [blocks]);

  const currentSlide = slides[currentIndex] || [];
  const progress = slides.length > 0 ? ((currentIndex + 1) / slides.length) * 100 : 0;

  const renderExercise = (block: PreviewBlock) => {
    const settings = (block.settings || {}) as any;
    switch (block.game_type) {
      case "fill_blanks":
        return <FillBlanksExercise settings={settings} onComplete={noop} />;
      case "sorting":
        return <SortingExercise settings={settings} onComplete={noop} />;
      case "match_arrows":
        return <MatchArrowsExercise settings={settings} onComplete={noop} />;
      case "translation":
        return <TranslationExercise settings={settings} onComplete={noop} />;
      case "missing_letters":
        return <MissingLettersExercise settings={settings} onComplete={noop} />;
      case "word_order":
        return <WordOrderExercise settings={settings} onComplete={noop} />;
      case "flashcards":
        return <FlashcardsExercise settings={settings} moduleId={null} onComplete={noop} />;
      case "quiz":
        return <QuizExercise settings={settings} onComplete={noop} />;
      case "dialogue_choice":
        return <DialogueChoiceExercise settings={settings} onComplete={noop} />;
      default:
        return (
          <div className="text-center py-8">
            <PuzzleIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Упражнение «{block.game_type}»</p>
          </div>
        );
    }
  };

  const renderBlock = (block: PreviewBlock) => {
    switch (block.block_type) {
      case "text":
        return (
          <div className="space-y-3">
            {block.title && <h3 className="text-xl font-bold text-foreground">{block.title}</h3>}
            <p className="text-base leading-relaxed whitespace-pre-wrap">{block.content}</p>
          </div>
        );

      case "image":
        return (
          <div className="space-y-3">
            {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
            {block.file_url && (
              <img
                src={block.file_url}
                alt={block.title || "Изображение урока"}
                loading="lazy"
                className="w-full max-h-[55vh] object-contain mx-auto rounded-2xl shadow"
              />
            )}
          </div>
        );

      case "file":
        return (
          <div className="text-center space-y-3">
            {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
            <div className="inline-flex flex-col items-center p-6 bg-muted/50 rounded-2xl">
              <FileText className="w-12 h-12 text-primary mb-3" />
              <p className="font-medium">{block.file_name}</p>
            </div>
          </div>
        );

      case "audio":
        return (
          <div className="space-y-3">
            {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
            <div className="max-w-xl mx-auto p-5 bg-muted/40 rounded-2xl border">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center">
                  <Music className="w-5 h-5 text-primary" />
                </div>
                <p className="font-semibold truncate flex-1">{block.file_name || "Аудио"}</p>
              </div>
              {block.file_url && (
                <audio controls preload="metadata" src={block.file_url} className="w-full" />
              )}
            </div>
          </div>
        );

      case "video_url": {
        const youtubeId = block.content ? getYouTubeId(block.content) : null;
        return (
          <div className="space-y-3">
            {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
            {youtubeId && (
              <div className="aspect-video rounded-xl overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube.com/embed/${youtubeId}`}
                  title={block.title || "Видео урока"}
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        );
      }

      case "game":
        return (
          <div className="text-center space-y-4 py-6">
            {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
            <div className="inline-flex p-5 rounded-2xl bg-primary/10">
              <Gamepad2 className="w-12 h-12 text-primary" />
            </div>
            <p className="text-muted-foreground text-sm max-w-sm mx-auto">
              В этом шаге игра. Поиграть можно после добавления модуля себе — в режиме просмотра
              игры недоступны.
            </p>
          </div>
        );

      case "exercise":
        return (
          <div className="space-y-3">
            {block.title && <h3 className="text-lg font-bold">{block.title}</h3>}
            {/* Interaction blocked: preview only */}
            <div className="relative">
              <div className="pointer-events-none select-none opacity-95">
                {renderExercise(block)}
              </div>
              <div className="absolute inset-0" aria-hidden="true" />
            </div>
          </div>
        );

      case "divider":
        return (
          <div className="py-6">
            <div className="h-px bg-border" />
            {block.title && (
              <p className="text-center text-muted-foreground mt-3">{block.title}</p>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={!!lessonId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl p-0 gap-0 max-h-[92dvh] flex flex-col overflow-hidden">
        <DialogHeader className="px-4 sm:px-6 pt-4 pb-3 border-b space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg line-clamp-2 text-left">
                {title}
              </DialogTitle>
              <DialogDescription className="text-xs text-left">
                {slides.length > 0
                  ? `Шаг ${currentIndex + 1} из ${slides.length}`
                  : "Просмотр содержимого"}
              </DialogDescription>
            </div>
            <Badge variant="secondary" className="shrink-0 bg-primary/10 text-primary border-0">
              <Eye className="w-3 h-3 mr-1" />
              Только просмотр
            </Badge>
          </div>
          {slides.length > 0 && <Progress value={progress} className="h-1" />}
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5">
          {isLoading ? (
            <div className="py-16 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Загружаем содержимое урока…</p>
            </div>
          ) : error ? (
            <p className="py-16 text-center text-sm text-muted-foreground">{error}</p>
          ) : slides.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              В этом уроке пока нет содержимого
            </p>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIndex}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                {currentSlide.map((b) => (
                  <div key={b.id} className="space-y-2">
                    <Badge variant="outline" className="text-[10px]">
                      {blockTypeLabels[b.block_type] || b.block_type}
                    </Badge>
                    {renderBlock(b)}
                  </div>
                ))}
              </motion.div>
            </AnimatePresence>
          )}
        </div>

        {slides.length > 0 && !isLoading && !error && (
          <div className="border-t p-3 sm:p-4 flex items-center justify-between gap-2 bg-card">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Назад
            </Button>
            <div className="flex gap-1 overflow-hidden max-w-[45%]">
              {slides.map((_, i) => (
                <button
                  key={i}
                  aria-label={`Шаг ${i + 1}`}
                  onClick={() => setCurrentIndex(i)}
                  className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                    i === currentIndex
                      ? "bg-primary"
                      : i < currentIndex
                        ? "bg-primary/50"
                        : "bg-muted-foreground/30"
                  }`}
                />
              ))}
            </div>
            <Button
              size="sm"
              onClick={() => setCurrentIndex((i) => Math.min(slides.length - 1, i + 1))}
              disabled={currentIndex === slides.length - 1}
            >
              Далее
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
