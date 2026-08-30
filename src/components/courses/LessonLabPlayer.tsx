import { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { soundManager } from "@/lib/soundManager";
import { checkAndCompleteAssignments } from "@/services/assignmentCompletionService";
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
  Music,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { BlasterGame } from "./BlasterGame";
import { MatchPairsGame } from "./MatchPairsGame";
import { PlaneGame } from "./PlaneGame";
import { TicTacToeGame } from "./TicTacToeGame";
import { PuzzleGame } from "./PuzzleGame";
import { SmartImage } from "./SmartImage";
import { SoupGame } from "./SoupGame";
import { CourseQuiz } from "./CourseQuiz";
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
import { LessonCompletionAnimation } from "./LessonCompletionAnimation";
import { useAuth } from "@/hooks/useAuth";
import { streakService } from "@/services/streakService";
import type { Json } from "@/integrations/supabase/types";
import { xpReward, calculateLevel } from "@/lib/xpSystem";
import catPilotExit from "@/assets/cat-pilot-exit.png";
import { fetchModuleSoupSentences, type SoupSentence } from "@/lib/moduleSoupCache";
import { extractGameCorrectableText } from "@/lib/correctionText";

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
}

interface LessonLabPlayerProps {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  onClose: () => void;
  onComplete?: () => void;
}

const blockTypeConfig = {
  text: { icon: Type, label: "Материал", color: "bg-blue-500" },
  image: { icon: Image, label: "Изображение", color: "bg-green-500" },
  file: { icon: FileText, label: "Файл", color: "bg-orange-500" },
  audio: { icon: Music, label: "Аудио", color: "bg-fuchsia-500" },
  video_url: { icon: Video, label: "Видео", color: "bg-red-500" },

  game: { icon: Gamepad2, label: "Игра", color: "bg-purple-500" },
  exercise: { icon: PuzzleIcon, label: "Упражнение", color: "bg-indigo-500" },
  wordwall: { icon: ExternalLink, label: "Wordwall", color: "bg-teal-500" },
  divider: { icon: Minus, label: "Раздел", color: "bg-gray-400" },
};

const gameTypeConfig = {
  blaster: { icon: Rocket, label: "Бластер", color: "bg-red-500" },
  match_pairs: { icon: Grid3X3, label: "Найди пару", color: "bg-blue-500" },
  plane: { icon: Rocket, label: "Кот-пилот", color: "bg-violet-500" },
  tictactoe: { icon: Grid3X3, label: "Крестики-нолики", color: "bg-amber-500" },
  quiz: { icon: FileQuestion, label: "Тест", color: "bg-green-500" },
  puzzle: { icon: PuzzleIcon, label: "Пазл", color: "bg-emerald-500" },
};

function getYouTubeId(url: string): string | null {
  const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

function getWordwallEmbedUrl(input: string): string {
  if (!input) return input;
  let url = input.trim();

  // If user pasted full <iframe ...> HTML, extract src
  const srcMatch = url.match(/<iframe[^>]*\ssrc=["']([^"']+)["']/i);
  if (srcMatch) url = srcMatch[1];

  // Add protocol if missing
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  // Convert resource/play URLs to embed format
  // e.g. https://wordwall.net/resource/12345/foo  → https://wordwall.net/embed/12345
  //      https://wordwall.net/play/12345/...     → https://wordwall.net/embed/12345
  try {
    const u = new URL(url);
    if (/(^|\.)wordwall\.net$/i.test(u.hostname)) {
      const m = u.pathname.match(/^\/(?:[a-z]{2}\/)?(?:resource|play)\/(\d+)/i);
      if (m) {
        return `https://wordwall.net/embed/${m[1]}`;
      }
    }
  } catch {
    // ignore parse errors, fall through
  }

  return url;
}

export function LessonLabPlayer({
  lessonId,
  lessonTitle,
  courseId,
  courseTitle,
  onClose,
  onComplete,
}: LessonLabPlayerProps) {
  const { user } = useAuth();
  const [blocks, setBlocks] = useState<LessonBlock[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [moduleCoverUrl, setModuleCoverUrl] = useState<string | null>(null);
  const [moduleId, setModuleId] = useState<string | null>(null);
  const [moduleSoupSentences, setModuleSoupSentences] = useState<SoupSentence[]>([]);
  const [languageProfileId, setLanguageProfileId] = useState<string | null>(null);
  const [targetLanguage, setTargetLanguage] = useState<string | null>(null);
  // Per-block game lifecycle: closed flag + remount key for "play again"
  const [gameExitState, setGameExitState] = useState<Record<number, { closed: boolean; key: number }>>({});

  // Track exercise scores
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [totalExercises, setTotalExercises] = useState(0);
  const exerciseBlocksRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    fetchData();
  }, [lessonId]);

  // Count exercise blocks on load
  useEffect(() => {
    const exerciseBlocks = blocks.filter(b => b.block_type === "exercise");
    exerciseBlocksRef.current = new Set(exerciseBlocks.map(b => b.id));
    setTotalExercises(exerciseBlocks.length);
  }, [blocks]);

  const fetchData = async () => {
    setIsLoading(true);
    setCorrectAnswers(0);
    setTotalExercises(0);
    setShowIntro(true);
    exerciseBlocksRef.current = new Set();
    
    try {
      // Fetch blocks
      const { data: blocksData, error: blocksError } = await supabase
        .from("lesson_blocks")
        .select("*")
        .eq("lesson_id", lessonId)
        .order("order_index");

      if (blocksError) throw blocksError;

      // Fetch words for games via the lesson↔word junction (m2m).
      const { data: linkRows, error: linkErr } = await supabase
        .from("lesson_words")
        .select("word_id")
        .eq("lesson_id", lessonId);
      if (linkErr) throw linkErr;

      const linkedIds = (linkRows || []).map((r) => r.word_id);
      let wordsData: { id: string; word: string; translation: string }[] = [];
      if (linkedIds.length > 0) {
        const { data, error: wordsError } = await supabase
          .from("words")
          .select("id, word, translation")
          .in("id", linkedIds);
        if (wordsError) throw wordsError;
        wordsData = data || [];
      }

      setBlocks((blocksData || []) as LessonBlock[]);
      setWords(wordsData);


      // Fetch course language profile
      const { data: courseData } = await supabase
        .from("courses")
        .select("language_profile_id")
        .eq("id", courseId)
        .maybeSingle();
      if (courseData?.language_profile_id) {
        setLanguageProfileId(courseData.language_profile_id);
      }

      // Fetch module cover for puzzle game
      const { data: lessonData } = await supabase
        .from("lessons")
        .select("module_id")
        .eq("id", lessonId)
        .maybeSingle();
      if (lessonData?.module_id) {
        setModuleId(lessonData.module_id);
        const [{ data: moduleData }, soupSents] = await Promise.all([
          supabase
            .from("modules")
            .select("cover_image_url, language_profile_id, target_language")
            .eq("id", lessonData.module_id)
            .maybeSingle(),
          fetchModuleSoupSentences(lessonData.module_id),
        ]);
        if (moduleData?.cover_image_url) {
          setModuleCoverUrl(moduleData.cover_image_url);
        }
        // Module-level profile wins over the course one; keep the language
        // label as a fallback so corrections still find their profile.
        if (moduleData?.language_profile_id) {
          setLanguageProfileId(moduleData.language_profile_id);
        }
        if (moduleData?.target_language) {
          setTargetLanguage(moduleData.target_language);
        }
        setModuleSoupSentences(soupSents);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Group consecutive blocks with settings.groupWithPrevious into a single slide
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

  // Handle exercise completion with score tracking
  const handleExerciseComplete = (wasCorrect?: boolean) => {
    if (wasCorrect !== undefined) {
      setCorrectAnswers(prev => prev + (wasCorrect ? 1 : 0));
    }
    goNext();
  };

  const goNext = () => {
    soundManager.play('next');
    if (currentIndex < slides.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Finish lesson and save progress
      finishLesson();
    }
  };

  const finishLesson = async () => {
    setIsCompleted(true);
    
    if (!user) return;

    // Calculate score percentage
    const scorePercent = totalExercises > 0 
      ? Math.round((correctAnswers / totalExercises) * 100)
      : 100; // If no exercises, give full score
    
    const xpEarned = xpReward("lesson_lab", { correct: correctAnswers });

    try {
      // Check for existing progress
      const { data: existingProgress } = await supabase
        .from("lesson_progress")
        .select("*")
        .eq("user_id", user.id)
        .eq("lesson_id", lessonId)
        .maybeSingle();

      if (existingProgress) {
        // Update only if new score is better
        if (scorePercent > (existingProgress.score || 0)) {
          await supabase
            .from("lesson_progress")
            .update({
              score: scorePercent,
              completed_at: new Date().toISOString(),
            })
            .eq("id", existingProgress.id);
        }
      } else {
        // Create new progress record
        await supabase.from("lesson_progress").insert({
          user_id: user.id,
          lesson_id: lessonId,
          score: scorePercent,
          completed_at: new Date().toISOString(),
        });
      }

      // Update profile XP
      const { data: profile } = await supabase
        .from("profiles")
        .select("xp, level")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        const newXp = profile.xp + xpEarned;
        const newLevel = calculateLevel(newXp);

        await supabase
          .from("profiles")
          .update({ xp: newXp, level: newLevel })
          .eq("id", user.id);
      }

      // Record activity for streak
      await streakService.recordActivity(user.id, {
        exerciseType: "lesson_lab",
        wordsCount: words.length,
        xpEarned,
      });

      // Auto-complete related assignments
      await checkAndCompleteAssignments(user.id, lessonId);
    } catch (error) {
      console.error("Error saving lesson progress:", error);
    }
  };

  const handleCompletionClose = () => {
    onComplete?.();
    onClose();
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setCorrectAnswers(0);
    setIsCompleted(false);
  };

  const goPrev = () => {
    if (currentIndex > 0) {
      soundManager.play('click');
      setCurrentIndex(currentIndex - 1);
    }
  };


  const markGameClosed = (idx: number) => {
    setGameExitState((prev) => ({
      ...prev,
      [idx]: { closed: true, key: prev[idx]?.key ?? 0 },
    }));
  };

  const replayGame = (idx: number) => {
    setGameExitState((prev) => ({
      ...prev,
      [idx]: { closed: false, key: (prev[idx]?.key ?? 0) + 1 },
    }));
  };

  const renderGameComponent = (gameType: string, idx: number) => {
    const keyN = gameExitState[idx]?.key ?? 0;
    const onClose = () => markGameClosed(idx);
    const correction = {
      originalText: extractGameCorrectableText(gameType, moduleSoupSentences, words),
      exerciseType: `game:${gameType}`,
      languageProfileId,
      targetLanguage,
      courseId,
      moduleId,
      lessonId,
    };
    switch (gameType) {
      case "blaster":
        return (
          <BlasterGame
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Бластер`}
            words={words}
            correction={correction}
            autoOpen
            onClose={onClose}
          />
        );
      case "match_pairs":
        return (
          <MatchPairsGame
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Пары`}
            words={words}
            correction={correction}
            autoOpen
            onClose={onClose}
          />
        );
      case "plane":
        return (
          <PlaneGame
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Кот-пилот`}
            words={words}
            correction={correction}
            autoOpen
            onClose={onClose}
          />
        );
      case "tictactoe":
        return (
          <TicTacToeGame
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Крестики-нолики`}
            words={words}
            correction={correction}
            autoOpen
            onClose={onClose}
          />
        );
      case "quiz":
        return (
          <CourseQuiz
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Тест`}
            wordCount={words.length}
            autoOpen
          />
        );
      case "flashcards": {
        // Backward compatibility: flashcards saved as "game" blocks render as exercise
        const block = currentSlide.find(b => b.game_type === "flashcards") || currentSlide[0];
        const flashSettings = block?.settings as Record<string, unknown> | null;
        if (flashSettings) {
          return <FlashcardsExercise settings={flashSettings as any} moduleId={moduleId} onComplete={() => handleExerciseComplete(true)} />;
        }
        return null;
      }
      case "puzzle": {
        const puzzleBlock = currentSlide.find(b => b.game_type === "puzzle") || currentSlide[0];
        const puzzleSettings = puzzleBlock?.settings as Record<string, unknown> | null;
        const puzzleImageUrl = (puzzleSettings?.puzzleImageUrl as string) || moduleCoverUrl || undefined;
        return (
          <PuzzleGame
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Пазл`}
            words={words}
            coverImageUrl={puzzleImageUrl}
            correction={correction}
            onClose={onClose}
          />
        );
      }
      case "soup": {
        // Reuse module-level Soup sentences (from the Games tab) with a
        // minimum-length filter (3 words for A1) so short entries never
        // reach the game.
        const MIN_WORDS = 3;
        const longEnough = (s: { words: string[] }) => s.words.length >= MIN_WORDS;
        let soupSentences: SoupSentence[] | undefined;
        const modLong = moduleSoupSentences.filter(longEnough);
        if (modLong.length > 0) {
          const normalize = (s: string) => s.toLowerCase().trim().replace(/[.,!?;:"'«»„"]/g, "");
          const lessonSet = new Set(words.map((w) => normalize(w.word)));
          const subset = modLong.filter((s) =>
            s.words.every((w) => lessonSet.has(normalize(w)))
          );
          soupSentences = subset.length > 0 ? subset : modLong;
        }
        return (
          <SoupGame
            key={keyN}
            courseId={courseId}
            courseTitle={`${lessonTitle} - Суп-переводчик`}
            words={words}
            customSentences={soupSentences}
            moduleId={moduleId ?? undefined}
            autoOpen
            onClose={onClose}
          />
        );
      }
      default:
        return null;
    }
  };

  const renderGameExitScreen = (idx: number) => (
    <div className="w-full flex flex-col items-center justify-center gap-2 py-8 px-4 text-center">
      <motion.img
        src={catPilotExit}
        alt="Кот-пилот"
        initial={{ opacity: 0, y: -20, rotate: -8 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 14 }}
        className="w-48 sm:w-64 h-auto drop-shadow-xl select-none pointer-events-none -mb-4 sm:-mb-6"
      />
      <div className="space-y-1">
        <h3 className="text-xl sm:text-2xl font-extrabold text-foreground">Ты вышел из игры</h3>
        <p className="text-sm text-muted-foreground">Хочешь попробовать снова?</p>
      </div>
      <Button
        size="lg"
        onClick={() => replayGame(idx)}
        className="rounded-full px-6 bg-gradient-to-r from-purple-500 to-pink-500 hover:opacity-90 text-white shadow-lg"
      >
        Пройти игру ещё раз
      </Button>
    </div>
  );



  const renderBlockContent = (block: LessonBlock) => {
    const config = blockTypeConfig[block.block_type];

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
              <SmartImage
                src={block.file_url}
                alt={block.title || "Image"}
                className="w-full flex items-center justify-center"
                imgClassName="w-full max-h-[90vh] object-contain mx-auto rounded-2xl shadow-xl"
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

      case "game": {
        const idx = currentIndex;
        const isClosed = gameExitState[idx]?.closed;
        return (
          <div>
            <div className="min-h-[40vh] flex items-center justify-center">
              {words.length > 0 && block.game_type ? (
                isClosed ? renderGameExitScreen(idx) : renderGameComponent(block.game_type, idx)
              ) : (
                <p className="text-center text-muted-foreground">
                  Добавьте слова в урок для игры
                </p>
              )}
            </div>
          </div>
        );
      }



      case "exercise": {
        const settings = block.settings as Record<string, unknown>;
        const handleScoreComplete = (score: number, total: number) => {
          handleExerciseComplete(total > 0 ? score / total >= 0.5 : true);
        };
        const exerciseNode = (() => {
          switch (block.game_type) {
            case "fill_blanks":
              return <FillBlanksExercise settings={settings as any} onComplete={handleScoreComplete} />;
            case "sorting":
              return <SortingExercise settings={settings as any} onComplete={handleScoreComplete} />;
            case "match_arrows":
              return <MatchArrowsExercise settings={settings as any} onComplete={handleScoreComplete} />;
            case "translation":
              return <TranslationExercise settings={settings as any} onComplete={handleScoreComplete} languageProfileId={languageProfileId} courseId={courseId} lessonId={lessonId} />;
            case "missing_letters":
              return <MissingLettersExercise settings={settings as any} onComplete={handleScoreComplete} />;
            case "word_order":
              return <WordOrderExercise settings={settings as any} onComplete={handleScoreComplete} />;
            case "flashcards":
              return <FlashcardsExercise settings={settings as any} moduleId={moduleId} onComplete={() => handleExerciseComplete(true)} />;
            case "quiz":
              return <QuizExercise settings={settings as any} onComplete={handleScoreComplete} />;
            case "dialogue_choice":
              return <DialogueChoiceExercise settings={settings as any} onComplete={handleScoreComplete} />;
            default:
              return (
                <div className="text-center py-8">
                  <PuzzleIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    Упражнение типа "{block.game_type}" пока не поддерживается
                  </p>
                </div>
              );
          }
        })();

        return <div>{exerciseNode}</div>;
      }

      case "wordwall":
        const embedUrl = block.content ? getWordwallEmbedUrl(block.content) : null;
        return (
          <div className="space-y-4">
            {block.title && (
              <h2 className="text-xl font-bold text-foreground">{block.title}</h2>
            )}
            {embedUrl ? (
              <>
                <div className="aspect-[4/3] sm:aspect-video rounded-xl overflow-hidden bg-muted shadow-lg border">
                  <iframe
                    src={embedUrl}
                    title={block.title || "Wordwall"}
                    className="w-full h-full"
                    allowFullScreen
                    allow="fullscreen"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
                <div className="text-right">
                  <a
                    href={embedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Открыть на Wordwall
                  </a>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <ExternalLink className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Ссылка на Wordwall не указана</p>
              </div>
            )}
          </div>
        );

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
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20"
      >
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </motion.div>
    );
  }

  if (blocks.length === 0) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20"
      >
        <div className="text-center py-8 bg-card rounded-3xl shadow-2xl p-8 mx-4 max-w-md">
          <Gamepad2 className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Урок пуст</h2>
          <p className="text-muted-foreground mb-4">
            Добавьте блоки контента в Лаборатории урока
          </p>
          <Button onClick={onClose}>Закрыть</Button>
        </div>
      </motion.div>
    );
  }

  // Calculate XP and percentage for completion animation
  const scorePercent = totalExercises > 0 
    ? Math.round((correctAnswers / totalExercises) * 100)
    : 100;
  const xpEarned = xpReward("lesson_lab", { correct: correctAnswers });

  // Show completion animation
  if (isCompleted) {
    return (
      <LessonCompletionAnimation
        lessonTitle={lessonTitle}
        score={correctAnswers}
        totalQuestions={totalExercises}
        xpEarned={xpEarned}
        isGuest={!user}
        onRestart={handleRestart}
        onClose={handleCompletionClose}
      />
    );
  }

  // Intro animation splash screen
  if (showIntro) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={() => soundManager.unlock()}
        className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary via-primary/80 to-accent overflow-hidden"
      >
        {/* Animated burst particles */}
        {Array.from({ length: 12 }).map((_, i) => (
          <motion.div
            key={i}
            initial={{ scale: 0, x: 0, y: 0, opacity: 1 }}
            animate={{
              scale: [0, 1.5, 0],
              x: [0, Math.cos((i * 30 * Math.PI) / 180) * 200],
              y: [0, Math.sin((i * 30 * Math.PI) / 180) * 200],
              opacity: [1, 0.8, 0],
            }}
            transition={{ duration: 1, delay: 0.2 }}
            className="absolute w-8 h-8 rounded-full"
            style={{
              background: `radial-gradient(circle, ${
                ["#FF6B6B", "#4ECDC4", "#FFE66D", "#95E1D3", "#F38181", "#AA96DA"][i % 6]
              } 0%, transparent 70%)`,
            }}
          />
        ))}

        {/* Central expanding circle */}
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: [0, 3, 50], opacity: [0, 0.5, 0] }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          className="absolute w-32 h-32 rounded-full bg-white/30"
        />

        {/* Lesson title with zoom animation */}
        <motion.div
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ 
            type: "spring", 
            stiffness: 200, 
            damping: 15, 
            delay: 0.1 
          }}
          onAnimationComplete={() => {
            setTimeout(() => setShowIntro(false), 600);
          }}
          className="relative z-10 text-center px-6"
        >
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mb-4"
          >
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="inline-block text-6xl mb-4"
            >
              🚀
            </motion.div>
          </motion.div>
          <motion.h1
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="text-3xl md:text-4xl font-bold text-white mb-3 drop-shadow-lg"
          >
            {lessonTitle}
          </motion.h1>
          <motion.p
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-white/80 text-lg"
          >
            {blocks.length} {blocks.length === 1 ? "шаг" : blocks.length < 5 ? "шага" : "шагов"}
          </motion.p>
        </motion.div>

        {/* Sparkle effects */}
        {Array.from({ length: 20 }).map((_, i) => (
          <motion.div
            key={`sparkle-${i}`}
            initial={{ 
              opacity: 0, 
              scale: 0,
              x: (Math.random() - 0.5) * 400,
              y: (Math.random() - 0.5) * 400,
            }}
            animate={{ 
              opacity: [0, 1, 0],
              scale: [0, 1, 0],
            }}
            transition={{ 
              duration: 0.8, 
              delay: 0.3 + Math.random() * 0.5,
              ease: "easeOut",
            }}
            className="absolute w-2 h-2 bg-white rounded-full"
          />
        ))}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 flex flex-col bg-background"
    >
      {/* Header with inline compact lesson-progress capsule (visually distinct from exercise progress) */}
      <div className="flex items-center justify-between gap-3 px-3 py-2 border-b bg-card/80 backdrop-blur-sm">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 hover:bg-destructive/10 shrink-0">
            <X className="w-4 h-4" />
          </Button>
          <div className="min-w-0 flex items-center gap-3 flex-1">
            <h3 className="font-semibold text-sm leading-tight truncate">{lessonTitle}</h3>
            <div className="flex items-center gap-2 shrink-0">
              <div
                className="relative h-2 w-20 sm:w-28 rounded-full bg-purple/15 overflow-hidden ring-1 ring-purple/30"
                role="progressbar"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Прогресс урока"
              >
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-purple to-pink"
                  initial={false}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
              <span className="text-[11px] font-semibold text-purple tabular-nums whitespace-nowrap">
                {currentIndex + 1}/{slides.length}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto p-6 md:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="space-y-8"
            >
              {currentSlide.map((b) => (
                <div key={b.id}>{renderBlockContent(b)}</div>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Navigation */}
      <div className="border-t bg-card/80 backdrop-blur-sm p-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Button
            variant="outline"
            onClick={goPrev}
            disabled={currentIndex === 0}
            className="min-w-[100px]"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Назад
          </Button>

          <div className="flex gap-1.5 items-center">
            {slides.map((_, index) => (
              <motion.button
                key={index}
                onClick={() => setCurrentIndex(index)}
                whileHover={{ scale: 1.3 }}
                whileTap={{ scale: 0.9 }}
                className={`w-2.5 h-2.5 rounded-full transition-all duration-200 ${
                  index === currentIndex 
                    ? "bg-primary w-4" 
                    : index < currentIndex 
                      ? "bg-primary/60"
                      : "bg-muted-foreground/30"
                }`}
              />
            ))}
          </div>

          <Button onClick={goNext} className="min-w-[120px]">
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
      </div>
    </motion.div>
  );
}
