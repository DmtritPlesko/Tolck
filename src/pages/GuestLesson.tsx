import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  X,
  Image,
  FileText,
  Video,
  Gamepad2,
  Type,
  Minus,
  Loader2,
  CheckCircle2,
  ExternalLink,
  Rocket,
  Grid3X3,
  FileQuestion,
  Layers,
  PuzzleIcon,
  BookOpen,
  Music,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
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
import { BlasterGame } from "@/components/courses/BlasterGame";
import { MatchPairsGame } from "@/components/courses/MatchPairsGame";
import { PlaneGame } from "@/components/courses/PlaneGame";
import { TicTacToeGame } from "@/components/courses/TicTacToeGame";
import { PuzzleGame } from "@/components/courses/PuzzleGame";
import { SoupGame } from "@/components/courses/SoupGame";
import { LessonCompletionAnimation } from "@/components/courses/LessonCompletionAnimation";
import type { Json } from "@/integrations/supabase/types";

interface LessonInfo {
  id: string;
  title: string;
  description: string | null;
  module_id: string | null;
  module_title: string | null;
  module_cover: string | null;
}

interface LessonBlock {
  id: string;
  lesson_id: string;
  block_type: "text" | "image" | "file" | "audio" | "video_url" | "game" | "divider" | "exercise";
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
  transcription?: string | null;
}

const blockTypeConfig = {
  text: { icon: Type, label: "Материал", color: "bg-blue-500" },
  image: { icon: Image, label: "Изображение", color: "bg-green-500" },
  file: { icon: FileText, label: "Файл", color: "bg-orange-500" },
  audio: { icon: Music, label: "Аудио", color: "bg-fuchsia-500" },
  video_url: { icon: Video, label: "Видео", color: "bg-red-500" },

  game: { icon: Gamepad2, label: "Игра", color: "bg-purple-500" },
  exercise: { icon: PuzzleIcon, label: "Упражнение", color: "bg-indigo-500" },
  divider: { icon: Minus, label: "Раздел", color: "bg-gray-400" },
};

const gameTypeConfig = {
  blaster: { icon: Rocket, label: "Бластер", color: "bg-red-500", component: "blaster" },
  match_pairs: { icon: Grid3X3, label: "Найди пару", color: "bg-blue-500", component: "match_pairs" },
  plane: { icon: Rocket, label: "Самолётик", color: "bg-orange-500", component: "plane" },
  tictactoe: { icon: Grid3X3, label: "Крестики-нолики", color: "bg-emerald-500", component: "tictactoe" },
  puzzle: { icon: PuzzleIcon, label: "Пазл", color: "bg-amber-500", component: "puzzle" },
  soup: { icon: Gamepad2, label: "Суп-переводчик", color: "bg-purple-500", component: "soup" },
  quiz: { icon: FileQuestion, label: "Тест", color: "bg-green-500", component: "quiz" },
  flashcards: { icon: Layers, label: "Карточки", color: "bg-purple-500", component: "flashcards" },
};

const GAME_MIN_WORDS: Record<string, number> = {
  blaster: 4,
  match_pairs: 4,
  plane: 3,
  tictactoe: 9,
  puzzle: 4,
  soup: 3,
};

function getYouTubeId(url: string): string | null {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

export default function GuestLesson() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  
  const [lessonInfo, setLessonInfo] = useState<LessonInfo | null>(null);
  const [blocks, setBlocks] = useState<LessonBlock[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [activeGame, setActiveGame] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadLesson();
    }
  }, [token]);

  const loadLesson = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Get lesson info using the public function
      const { data: lessonData, error: lessonError } = await supabase
        .rpc('get_public_lesson', { _token: token });

      if (lessonError) throw lessonError;
      
      if (!lessonData || lessonData.length === 0) {
        setError("Урок не найден или ссылка недействительна");
        setIsLoading(false);
        return;
      }

      const lesson = lessonData[0] as LessonInfo;
      setLessonInfo(lesson);

      // Fetch blocks
      const { data: blocksData, error: blocksError } = await supabase
        .from("lesson_blocks")
        .select("*")
        .eq("lesson_id", lesson.id)
        .order("order_index");

      if (blocksError) throw blocksError;

      // Fetch words: both directly linked (words.lesson_id) and via lesson_words
      const [directRes, linkRes] = await Promise.all([
        supabase
          .from("words")
          .select("id, word, translation, transcription")
          .eq("lesson_id", lesson.id),
        supabase.from("lesson_words").select("word_id").eq("lesson_id", lesson.id),
      ]);

      if (directRes.error) throw directRes.error;

      const wordsMap = new Map<string, Word>();
      for (const w of directRes.data || []) wordsMap.set(w.id, w as Word);

      const linkedIds = (linkRes.data || [])
        .map((r) => r.word_id)
        .filter((id) => !wordsMap.has(id));
      if (linkedIds.length > 0) {
        const { data: linkedWords } = await supabase
          .from("words")
          .select("id, word, translation, transcription")
          .in("id", linkedIds);
        for (const w of linkedWords || []) wordsMap.set(w.id, w as Word);
      }
      const wordsData = Array.from(wordsMap.values());


      setBlocks((blocksData || []) as LessonBlock[]);
      setWords(wordsData || []);
    } catch (err) {
      console.error("Error loading lesson:", err);
      setError("Ошибка загрузки урока");
    } finally {
      setIsLoading(false);
    }
  };

  const slides = useMemo<LessonBlock[][]>(() => {
    const result: LessonBlock[][] = [];
    blocks.forEach((b, i) => {
      const grouped = !!(b.settings as Record<string, unknown> | null)?.groupWithPrevious;
      if (i === 0 || !grouped || result.length === 0) {
        result.push([b]);
      } else {
        result[result.length - 1].push(b);
      }
    });
    return result;
  }, [blocks]);

  const currentSlide = slides[currentIndex] || [];
  const currentBlock = currentSlide[0];
  const progress = slides.length > 0 ? ((currentIndex + 1) / slides.length) * 100 : 0;

  const goNext = () => {
    if (currentIndex < slides.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setIsCompleted(true);
    }
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const renderBlockContent = (block: LessonBlock) => {
    switch (block.block_type) {
      case "text":
        return (
          <div className="space-y-4">
            {block.title && (
              <h2 className="text-2xl font-bold text-foreground">{block.title}</h2>
            )}
            <div className="prose prose-lg max-w-none dark:prose-invert">
              <p className="text-lg leading-relaxed whitespace-pre-wrap">
                {block.content}
              </p>
            </div>
          </div>
        );

      case "image":
        return (
          <div className="space-y-4">
            {block.title && (
              <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
            )}
            {block.file_url && (
              <img
                src={block.file_url}
                alt={block.title || "Image"}
                className="w-full max-h-[90vh] object-contain mx-auto rounded-2xl shadow-xl"
              />
            )}
          </div>
        );

      case "file":
        return (
          <div className="space-y-4 text-center">
            {block.title && (
              <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
            )}
            <div className="inline-flex flex-col items-center p-8 bg-muted/50 rounded-2xl">
              <FileText className="w-16 h-16 text-primary mb-4" />
              <p className="font-medium mb-2">{block.file_name}</p>
              {block.file_url && (
                <Button asChild>
                  <a href={block.file_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Открыть файл
                  </a>
                </Button>
              )}
            </div>
          </div>
        );

      case "audio":
        return (
          <div className="space-y-4">
            {block.title && (
              <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
            )}
            {block.file_url && (
              <div className="max-w-2xl mx-auto p-6 bg-gradient-to-br from-fuchsia-500/10 to-purple-500/10 rounded-2xl border border-fuchsia-500/20 shadow-lg">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500 to-purple-500 flex items-center justify-center shadow-md">
                    <Music className="w-6 h-6 text-white" />
                  </div>
                  <p className="font-semibold truncate flex-1">{block.file_name || "Аудио"}</p>
                </div>
                <audio controls preload="metadata" src={block.file_url} className="w-full" />
              </div>
            )}
          </div>
        );


      case "video_url":

        const youtubeId = block.content ? getYouTubeId(block.content) : null;
        return (
          <div className="space-y-4">
            {block.title && (
              <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
            )}
            {youtubeId && (
              <div className="aspect-video rounded-xl overflow-hidden bg-black shadow-lg">
                <iframe
                  src={`https://www.youtube.com/embed/${youtubeId}`}
                  className="w-full h-full"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        );

      case "game":
        const gameConfig = block.game_type 
          ? gameTypeConfig[block.game_type as keyof typeof gameTypeConfig]
          : null;
        const GameIcon = gameConfig?.icon || Gamepad2;

        // For games, render a launcher button instead of embedding game directly
        // Games will open in fullscreen overlay via state
        const minWords = (block.game_type && GAME_MIN_WORDS[block.game_type]) || 4;
        const isSupportedGame = !!block.game_type && block.game_type in GAME_MIN_WORDS;

        if (isSupportedGame && words.length >= minWords) {
          return (
            <div className="text-center space-y-6">
              {block.title && (
                <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
              )}
              <div className={`inline-flex p-6 rounded-2xl ${gameConfig?.color || "bg-purple-500"}`}>
                <GameIcon className="w-16 h-16 text-white" />
              </div>
              <p className="text-muted-foreground">
                {gameConfig?.label || "Игра"} • {words.length} слов
              </p>
              <Button 
                size="lg" 
                onClick={() => setActiveGame(block.game_type)}
                className="text-lg px-8"
              >
                <Gamepad2 className="w-5 h-5 mr-2" />
                Играть
              </Button>
            </div>
          );
        }

        // Fallback for games without enough words
        return (
          <div className="text-center space-y-6">
            {block.title && (
              <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
            )}
            <div className={`inline-flex p-6 rounded-2xl ${gameConfig?.color || "bg-purple-500"}`}>
              <GameIcon className="w-16 h-16 text-white" />
            </div>
            <p className="text-muted-foreground">
              {words.length > 0 
                ? `Для игры нужно минимум ${minWords} слов (сейчас: ${words.length})`
                : "Нет слов для игры"
              }
            </p>
          </div>
        );

      case "exercise":
        const settings = block.settings as Record<string, unknown>;
        switch (block.game_type) {
          case "fill_blanks":
            return <FillBlanksExercise settings={settings as any} onComplete={goNext} />;
          case "sorting":
            return <SortingExercise settings={settings as any} onComplete={goNext} />;
          case "match_arrows":
            return <MatchArrowsExercise settings={settings as any} onComplete={goNext} />;
          case "translation":
            return <TranslationExercise settings={settings as any} onComplete={goNext} />;
          case "missing_letters":
            return <MissingLettersExercise settings={settings as any} onComplete={goNext} />;
          case "word_order":
            return <WordOrderExercise settings={settings as any} onComplete={goNext} />;
          case "flashcards":
            return <FlashcardsExercise settings={settings as any} moduleId={lessonInfo?.module_id ?? null} onComplete={goNext} />;
          case "quiz":
            return <QuizExercise settings={settings as any} onComplete={goNext} />;
          case "dialogue_choice":
            return <DialogueChoiceExercise settings={settings as any} onComplete={goNext} />;
          default:
            return (
              <div className="text-center py-8">
                <PuzzleIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  Упражнение типа "{block.game_type}" 
                </p>
              </div>
            );
        }

      case "divider":
        return (
          <div className="py-8">
            <div className="h-px bg-border" />
            {block.title && (
              <p className="text-center text-muted-foreground mt-4">{block.title}</p>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Загрузка урока...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-6">
            <X className="w-10 h-10 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold mb-2">{error}</h1>
          <p className="text-muted-foreground mb-6">
            Возможно, ссылка устарела или урок был удалён
          </p>
          <Button onClick={() => navigate("/")}>
            На главную
          </Button>
        </div>
      </div>
    );
  }

  if (isCompleted) {
    return (
      <LessonCompletionAnimation
        lessonTitle={lessonInfo?.title || "Урок"}
        isGuest={true}
        onRestart={() => {
          setCurrentIndex(0);
          setIsCompleted(false);
        }}
        onClose={() => navigate("/")}
        onRegister={() => navigate("/auth")}
      />
    );
  }

  if (blocks.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-6">
            <BookOpen className="w-10 h-10 text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-bold mb-2">{lessonInfo?.title}</h1>
          <p className="text-muted-foreground mb-6">
            В этом уроке пока нет контента
          </p>
          <Button onClick={() => navigate("/")}>
            На главную
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-lg border-b shadow-sm">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <X className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="font-bold line-clamp-1 text-foreground">{lessonInfo?.title}</h1>
              <p className="text-sm text-muted-foreground">
                Шаг {currentIndex + 1} из {slides.length}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="hidden sm:flex bg-primary/10 text-primary border-0">
              <Gamepad2 className="w-3 h-3 mr-1" />
              Гостевой режим
            </Badge>
            <Badge variant="outline" className="bg-card">
              {blockTypeConfig[currentBlock.block_type].label}
            </Badge>
          </div>
        </div>
        <Progress value={progress} className="h-1 rounded-none" />
      </header>

      {/* Content */}
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="min-h-[50vh] bg-card text-card-foreground rounded-2xl p-4 sm:p-6 shadow-sm border space-y-8"
          >
            {currentSlide.map((b) => (
              <div key={b.id}>{renderBlockContent(b)}</div>
            ))}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Navigation */}
      <footer className="sticky bottom-0 bg-card/95 backdrop-blur-lg border-t py-4 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="container mx-auto px-4 flex items-center justify-between max-w-4xl">
          <Button
            variant="outline"
            onClick={goPrev}
            disabled={currentIndex === 0}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Назад
          </Button>

          <div className="flex gap-1 max-w-[200px] overflow-hidden">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`w-2 h-2 rounded-full transition-colors flex-shrink-0 ${
                  index === currentIndex 
                    ? "bg-primary" 
                    : index < currentIndex 
                      ? "bg-primary/50"
                      : "bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>

          <Button onClick={goNext}>
            {currentIndex === slides.length - 1 ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Завершить
              </>
            ) : (
              <>
                Далее
                <ArrowRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </footer>

      {/* Fullscreen Game Overlays - используем те же игры, что и на платформе */}
      {activeGame === "blaster" && words.length >= 4 && (
        <BlasterGame
          courseId={lessonInfo?.module_id || lessonInfo?.id || ""}
          courseTitle={lessonInfo?.title || "Урок"}
          words={words}
          renderTrigger={(open) => <AutoOpenTrigger open={open} />}
          onClose={() => setActiveGame(null)}
        />
      )}

      {activeGame === "match_pairs" && words.length >= 4 && (
        <MatchPairsGame
          courseId={lessonInfo?.module_id || lessonInfo?.id || ""}
          courseTitle={lessonInfo?.title || "Урок"}
          words={words}
          renderTrigger={(open) => <AutoOpenTrigger open={open} />}
          onClose={() => setActiveGame(null)}
        />
      )}

      {activeGame === "plane" && words.length >= 3 && (
        <PlaneGame
          courseId={lessonInfo?.module_id || lessonInfo?.id || ""}
          courseTitle={lessonInfo?.title || "Урок"}
          words={words}
          renderTrigger={(open) => <AutoOpenTrigger open={open} />}
          onClose={() => setActiveGame(null)}
        />
      )}

      {activeGame === "tictactoe" && words.length >= 9 && (
        <TicTacToeGame
          courseId={lessonInfo?.module_id || lessonInfo?.id || ""}
          courseTitle={lessonInfo?.title || "Урок"}
          words={words}
          renderTrigger={(open) => <AutoOpenTrigger open={open} />}
          onClose={() => setActiveGame(null)}
        />
      )}

      {activeGame === "puzzle" && words.length >= 4 && (
        <PuzzleGame
          courseId={lessonInfo?.module_id || lessonInfo?.id || ""}
          courseTitle={lessonInfo?.title || "Урок"}
          words={words}
          coverImageUrl={
            ((currentBlock?.settings as Record<string, unknown> | null)?.puzzleImageUrl as string) ||
            lessonInfo?.module_cover ||
            undefined
          }
          renderTrigger={(open) => <AutoOpenTrigger open={open} />}
          onClose={() => setActiveGame(null)}
        />
      )}


      {activeGame === "soup" && words.length >= 3 && (
        <SoupGame
          courseId={lessonInfo?.module_id || lessonInfo?.id || ""}
          courseTitle={lessonInfo?.title || "Урок"}
          words={words}
          guestToken={token}
          renderTrigger={(open) => <AutoOpenTrigger open={open} />}
          onClose={() => setActiveGame(null)}
        />
      )}
    </div>
  );
}

const AutoOpenTrigger = ({ open }: { open: () => void }) => {
  useEffect(() => { open(); /* eslint-disable-next-line */ }, []);
  return null;
};
