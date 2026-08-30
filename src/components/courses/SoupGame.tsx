import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChefHat, Sparkles, Star, Trophy, Loader2, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { fetchModuleSoupSentences } from "@/lib/moduleSoupCache";
import { streakService } from "@/services/streakService";
import { useAchievements } from "@/hooks/useAchievements";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { calculateLevel } from "@/lib/xpSystem";
import { cn } from "@/lib/utils";
import kitchenBg from "@/assets/games/soup-kitchen-bg.jpg";
import potImage from "@/assets/games/soup-pot.png";
import { getDishImage } from "@/services/dishImageCacheService";
import { CorrectSentenceButton } from "@/components/learning/CorrectSentenceButton";

export interface SoupDish {
  name: string;
  wikipediaTitle?: string;
  description?: string;
}

export interface SoupSentence {
  original: string; // на родном языке
  words: string[]; // на изучаемом, в правильном порядке
  dish?: SoupDish; // культурное блюдо, показываемое по окончании
}

interface Word {
  id: string;
  word: string;
  translation: string;
}

interface SoupGameProps {
  courseId: string;
  courseTitle: string;
  words: Word[];
  targetLanguage?: string;
  nativeLanguage?: string;
  learnerLevel?: string;
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  customSentences?: SoupSentence[];
  customInstruction?: string;
  maxRounds?: number;
  autoOpen?: boolean;
  guestToken?: string;
  /** Optional module id — enables using the module-level sentence cache as a
   *  fallback before hitting the AI generator. */
  moduleId?: string;
}

const INGREDIENT_EMOJIS = ["🥕", "🧅", "🍅", "🥔", "🌽", "🧄", "🥦", "🫑", "🍄", "🌿", "🥬", "🌶️"];

export const SoupGame = ({
  courseId,
  courseTitle,
  words,
  targetLanguage,
  nativeLanguage,
  learnerLevel,
  renderTrigger,
  onClose,
  customSentences,
  customInstruction,
  maxRounds,
  autoOpen,
  guestToken,
  moduleId,
}: SoupGameProps) => {

  const { toast } = useToast();
  const { user } = useAuth();
  const { checkAndAwardAchievements } = useAchievements();
  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();

  const [isOpen, setIsOpen] = useState(false);
  const [gameState, setGameState] = useState<"menu" | "loading" | "playing" | "gameover">("menu");
  const [sentences, setSentences] = useState<SoupSentence[]>([]);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [dropped, setDropped] = useState<number[]>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const [shake, setShake] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [bubbles, setBubbles] = useState<{ id: number; x: number; born: number }[]>([]);
  const bubbleId = useRef(0);

  const sentence = sentences[sentenceIdx];

  const positions = useMemo(() => {
    if (!sentence) return [];
    const total = sentence.words.length;
    // Fewer columns => wider cells => long words don't clip
    const cols = total <= 2 ? total : total <= 4 ? 2 : total <= 6 ? 3 : total <= 9 ? 3 : 4;
    const rows = Math.ceil(total / cols);
    const slots = sentence.words.map((_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      // Inset 6% on each side so chips never touch container edges
      const x = 6 + ((col + 0.5) / cols) * 88;
      const y = 8 + ((row + 0.5) / rows) * 84;
      return { x, y, cellW: 88 / cols, cellH: 84 / rows };
    });
    // Deterministic shuffle per sentence so words don't sit in reading order
    // (which would make the drag-and-drop puzzle trivial). We derange the
    // mapping so no word ends up in its "correct" slot when total > 1.
    const seedStr = (sentence.original || "") + "|" + total;
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const order = slots.map((_, i) => i);
    for (let attempt = 0; attempt < 20; attempt++) {
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      if (total < 2 || order.some((v, i) => v !== i)) break;
    }
    // positions[i] is the slot assigned to word i
    return order.map((slotIdx) => slots[slotIdx]);
  }, [sentence]);


  // Pot bubbles animation
  useEffect(() => {
    if (gameState !== "playing") return;
    const interval = setInterval(() => {
      setBubbles((b) => {
        const now = Date.now();
        const next = b.filter((x) => now - x.born < 2200);
        // Multiple bubbles per tick for a livelier boil
        const count = 1 + Math.floor(Math.random() * 3);
        for (let k = 0; k < count; k++) {
          next.push({ id: ++bubbleId.current, x: 18 + Math.random() * 64, born: now });
        }
        return next;
      });
    }, 160);
    return () => clearInterval(interval);
  }, [gameState]);

  const loadSentences = useCallback(async () => {
    setGameState("loading");
    // Min word count per sentence — enforced so easier levels don't get
    // trivial two-word phrases.
    const level = (learnerLevel || "A1").toUpperCase();
    const minWords = level === "A1" ? 3 : 2;
    const normalizeDish = (value: unknown): SoupDish | undefined => {
      if (!value || typeof value !== "object") return undefined;
      const raw = value as { name?: unknown; wikipediaTitle?: unknown; description?: unknown };
      const name = typeof raw.name === "string" ? raw.name.trim() : "";
      if (!name) return undefined;
      return {
        name,
        wikipediaTitle:
          typeof raw.wikipediaTitle === "string" && raw.wikipediaTitle.trim() ? raw.wikipediaTitle.trim() : undefined,
        description:
          typeof raw.description === "string" && raw.description.trim() ? raw.description.trim() : undefined,
      };
    };
    const normalizeSentence = (s: unknown): SoupSentence | null => {
      if (!s || typeof s !== "object") return null;
      const raw = s as { original?: unknown; source?: unknown; target?: unknown; words?: unknown; dish?: unknown };
      const original = typeof raw.original === "string"
        ? raw.original.trim()
        : typeof raw.source === "string"
          ? raw.source.trim()
          : "";
      const sentenceWords = Array.isArray(raw.words)
        ? raw.words.map((word) => String(word).trim()).filter(Boolean)
        : typeof raw.target === "string"
          ? raw.target.trim().split(/\s+/).filter(Boolean)
          : [];
      if (!original || sentenceWords.length === 0) return null;
      const dish = normalizeDish(raw.dish);
      return dish ? { original, words: sentenceWords, dish } : { original, words: sentenceWords };
    };

    const normalizeList = (list: unknown): SoupSentence[] =>
      Array.isArray(list)
        ? list.map(normalizeSentence).filter((s): s is SoupSentence => Boolean(s))
        : [];
    const isValid = (s: SoupSentence) => s.words.length >= minWords;
    // Small helper that commits a batch of sentences to state and starts play.
    const commit = (list: SoupSentence[]) => {
      const limited = maxRounds && maxRounds > 0 ? list.slice(0, maxRounds) : list;
      setSentences(limited);
      setSentenceIdx(0);
      setDropped([]);
      setSuccess(false);
      setError(null);
      setScore(0);
      setGameState("playing");
    };
    try {
      // 1) Teacher-provided lesson-level sentences take priority.
      if (customSentences && customSentences.length > 0) {
        const valid = normalizeList(customSentences).filter(isValid);
        if (valid.length > 0) {
          commit(valid);
          return;
        }
      }

      // 2) Module-level sentence cache (Games tab). Reused across every
      //    lesson in the module so we don't hit the AI when the teacher
      //    already curated sentences at the module level.
      if (moduleId) {
        const modCache = await fetchModuleSoupSentences(moduleId);
        const modValid = normalizeList(modCache).filter(isValid);
        if (modValid.length > 0) {
          commit(modValid);
          return;
        }
      }

      // For logged-in users, supabase.functions.invoke auto-attaches a fresh
      // Authorization header (refreshing the token if needed). For guests there
      // is no session — we authorize via guestToken on the server.
      if (!guestToken) {
        // Force a refresh attempt so we never send a stale/expired token
        await supabase.auth.getSession();
      }
      const response = await supabase.functions.invoke("generate-exercise-content", {
        body: {
          exerciseType: "soup",
          words: words.map((w) => ({ word: w.word, translation: w.translation })),
          lessonTitle: courseTitle,
          targetLanguage,
          nativeLanguage,
          learnerLevel: level,
          customInstruction,
          maxItems: maxRounds,
          minWordsPerSentence: minWords,
          guestToken,
        },
      });


      if (response.error) throw new Error(response.error.message);
      if (response.data?.error) throw new Error(response.data.error);

      const generated = normalizeList(response.data?.settings?.sentences || []);
      const valid = generated.filter(isValid);

      if (valid.length > 0) {
        commit(valid);
        return;
      }

      // 4) Last-resort fallback: if AI came back empty, reuse cached module
      //    sentences only when they still satisfy the minimum length.
      if (moduleId) {
        const modCache = await fetchModuleSoupSentences(moduleId);
        const modValid = normalizeList(modCache).filter(isValid);
        if (modValid.length > 0) {
          commit(modValid);
          return;
        }
      }
      throw new Error("AI не вернул предложения");
    } catch (err) {
      console.error("Soup game generation error:", err);
      toast({
        title: "Не удалось сгенерировать",
        description: err instanceof Error && err.message !== "Edge Function returned a non-2xx status code"
          ? err.message
          : "Попробуйте ещё раз",
        variant: "destructive",
      });
      setGameState("menu");
    }
  }, [words, courseTitle, targetLanguage, nativeLanguage, learnerLevel, toast, customSentences, customInstruction, maxRounds, guestToken, moduleId]);

  const handleDrop = (idx: number) => {
    if (success || dropped.includes(idx)) return;
    const expected = sentence.words.findIndex((_, i) => !dropped.includes(i) && sentence.words[i] === sentence.words[dropped.length]);
    // Determine the next correct index
    const nextCorrectIdx = dropped.length;
    const droppedWord = sentence.words[idx];
    const expectedWord = sentence.words[nextCorrectIdx];

    if (droppedWord !== expectedWord || idx !== nextCorrectIdx) {
      setShake(true);
      setError(`«${droppedWord}» — не подходит здесь!`);
      onWrongAnswer();
      setTimeout(() => setShake(false), 500);
      setTimeout(() => setError(null), 1800);
      setDragging(null);
      return;
    }

    const next = [...dropped, idx];
    setDropped(next);
    setError(null);
    onCorrectAnswer();

    if (next.length === sentence.words.length) {
      setSuccess(true);
      setScore((s) => s + 10);
      onExerciseComplete();
    }
    setDragging(null);
  };

  const handleNext = () => {
    if (sentenceIdx + 1 >= sentences.length) {
      finishGame();
      return;
    }
    setSentenceIdx((i) => i + 1);
    setDropped([]);
    setSuccess(false);
    setError(null);
  };

  const finishGame = useCallback(async () => {
    setGameState("gameover");
    if (!user) return;
    try {
      const xpEarned = Math.min(25, score);
      const { data: profile } = await supabase
        .from("profiles")
        .select("xp, level")
        .eq("id", user.id)
        .single();
      if (profile) {
        const newXp = profile.xp + xpEarned;
        await supabase
          .from("profiles")
          .update({ xp: newXp, level: calculateLevel(newXp) })
          .eq("id", user.id);
      }
      await streakService.recordActivity(user.id, {
        exerciseType: "soup",
        wordsCount: sentences.reduce((acc, s) => acc + s.words.length, 0),
        xpEarned,
      });
      await checkAndAwardAchievements(user.id);
    } catch (err) {
      console.error("Soup save error:", err);
    }
  }, [user, score, sentences, checkAndAwardAchievements]);

  const handleOpen = () => {
    if (words.length < 3) {
      toast({
        title: "Недостаточно слов",
        description: "Для игры нужно минимум 3 слова",
        variant: "destructive",
      });
      return;
    }
    setIsOpen(true);
  };

  useEffect(() => {
    if (autoOpen) handleOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  const closeGame = () => {
    setIsOpen(false);
    setGameState("menu");
    setSentences([]);
    setDropped([]);
    setSuccess(false);
    onClose?.();
  };

  return (
    <>
      {renderTrigger ? (
        renderTrigger(handleOpen)
      ) : autoOpen ? null : (
        <Button
          onClick={(e) => {
            e.stopPropagation();
            handleOpen();
          }}
          size="sm"
          className="bg-gradient-to-r from-orange-500 to-amber-600 text-white gap-1 shadow-lg"
        >
          <ChefHat className="w-4 h-4" />
          Суп-переводчик
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={(o) => (o ? setIsOpen(true) : closeGame())}>
        <DialogContent
          className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-screen !rounded-none p-0 overflow-hidden border-0"
          style={{
            backgroundImage: `linear-gradient(to bottom, rgba(26,10,2,0.78), rgba(26,10,2,0.55) 45%, rgba(26,10,2,0.85)), url(${kitchenBg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <SoupGameContent
            gameState={gameState}
            sentence={sentence}
            sentences={sentences}
            sentenceIdx={sentenceIdx}
            dropped={dropped}
            positions={positions}
            shake={shake}
            success={success}
            error={error}
            score={score}
            bubbles={bubbles}
            courseTitle={courseTitle}
            targetLanguage={targetLanguage}
            courseId={courseId}
            moduleId={moduleId}
            onStart={loadSentences}
            onDrop={handleDrop}
            onDrag={setDragging}
            dragging={dragging}
            onNext={handleNext}
            onClose={closeGame}
            onRestart={loadSentences}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

interface ContentProps {
  gameState: "menu" | "loading" | "playing" | "gameover";
  sentence?: SoupSentence;
  sentences: SoupSentence[];
  sentenceIdx: number;
  dropped: number[];
  positions: { x: number; y: number; cellW: number; cellH: number }[];
  shake: boolean;
  success: boolean;
  error: string | null;
  score: number;
  bubbles: { id: number; x: number; born: number }[];
  courseTitle: string;
  targetLanguage?: string;
  courseId?: string;
  moduleId?: string;
  lessonId?: string;
  languageProfileId?: string | null;
  dragging: number | null;
  onStart: () => void;
  onDrop: (idx: number) => void;
  onDrag: (idx: number | null) => void;
  onNext: () => void;
  onClose: () => void;
  onRestart: () => void;
}

export const SoupGameContent = ({
  gameState,
  sentence,
  sentences,
  sentenceIdx,
  dropped,
  positions,
  shake,
  success,
  error,
  score,
  bubbles,
  courseTitle,
  targetLanguage,
  courseId,
  moduleId,
  lessonId,
  languageProfileId = null,
  dragging,
  onStart,
  onDrop,
  onDrag,
  onNext,
  onClose,
  onRestart,
}: ContentProps) => {
  const ingredientsAreaRef = useRef<HTMLDivElement>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const potRef = useRef<HTMLDivElement>(null);
  const [hoverPot, setHoverPot] = useState(false);

  // Cultural dish reveal: fetch a real photo via shared 3-tier cache
  const [dishImage, setDishImage] = useState<string | null>(null);
  const [dishLoading, setDishLoading] = useState(false);
  const dishReqRef = useRef(0);

  useEffect(() => {
    if (!success || !sentence?.dish) {
      setDishImage(null);
      setDishLoading(false);
      return;
    }
    const dish = sentence.dish;
    const title = (dish.wikipediaTitle || dish.name || "").trim();
    if (!title) return;
    const reqId = ++dishReqRef.current;
    setDishLoading(true);
    setDishImage(null);
    (async () => {
      let result = await getDishImage({
        wikipediaTitle: title,
        languageCode: targetLanguage,
        dishName: dish.name,
      });
      // Fallback: try dish name if title yielded nothing
      if (!result.imageUrl && dish.name && dish.name !== title) {
        result = await getDishImage({
          wikipediaTitle: dish.name,
          languageCode: targetLanguage,
          dishName: dish.name,
        });
      }
      if (reqId !== dishReqRef.current) return;
      setDishImage(result.imageUrl);
      setDishLoading(false);
    })();
  }, [success, sentence, targetLanguage]);


  const getEventClientPoint = useCallback((event: any): { x: number; y: number } | null => {
    if (event?.touches?.[0]) return { x: event.touches[0].clientX, y: event.touches[0].clientY };
    if (event?.changedTouches?.[0]) return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
    if (typeof event?.clientX === "number") return { x: event.clientX, y: event.clientY };
    return null;
  }, []);

  const isOverPotPoint = useCallback((x: number, y: number) => {
    const rect = potRef.current?.getBoundingClientRect();
    if (!rect) return false;
    // Generous hit area for touch
    const pad = 40;
    return (
      x >= rect.left - pad &&
      x <= rect.right + pad &&
      y >= rect.top - pad &&
      y <= rect.bottom + pad
    );
  }, []);

  return (
    <div className="relative w-full h-full flex flex-col">
      {/* Wood texture overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-30"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, rgba(139,90,43,0.15) 0px, rgba(139,90,43,0.15) 1px, transparent 1px, transparent 24px)",
        }}
      />

      <div className="absolute top-3 right-3 z-[60] flex items-center gap-2">
        {sentence && (
          <CorrectSentenceButton
            originalText={`${sentence.original} → ${sentence.words.join(" ")}`}
            targetLanguage={targetLanguage}
            languageProfileId={languageProfileId}
            courseId={courseId}
            moduleId={moduleId}
            lessonId={lessonId}
            exerciseType="soup"
            variant="hint"
            className="h-11 w-11 rounded-full bg-black/70 backdrop-blur-sm text-amber-300 hover:bg-black/90 hover:text-amber-200 shadow-lg ring-2 ring-white/40 [&>svg]:h-5 [&>svg]:w-5"
          />
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Закрыть игру"
          className="h-11 w-11 rounded-full bg-black/70 backdrop-blur-sm text-white hover:text-white hover:bg-black/90 shadow-lg ring-2 ring-white/40"
        >
          <X className="w-5 h-5" />
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {gameState === "menu" && (
          <motion.div
            key="menu"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex-1 flex flex-col items-center justify-center p-8 text-center relative z-10"
          >
            <motion.div
              animate={{ y: [0, -8, 0], rotate: [-3, 3, -3] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="text-8xl mb-6 drop-shadow-2xl"
            >
              🫕
            </motion.div>
            <h2 className="text-4xl font-black bg-gradient-to-r from-amber-300 via-orange-300 to-yellow-200 bg-clip-text text-transparent mb-2">
              СУП-ПЕРЕВОДЧИК
            </h2>
            <p className="text-amber-200/80 mb-1">{courseTitle}</p>
            <p className="text-amber-200/60 text-sm max-w-md mb-8">
              Перетаскивай слова-ингредиенты в кастрюлю в правильном порядке, чтобы сварить идеальный перевод!
            </p>
            <Button
              size="lg"
              onClick={onStart}
              className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 hover:from-orange-600 hover:via-amber-600 hover:to-yellow-600 text-white font-bold text-lg px-10 py-6 rounded-2xl shadow-2xl shadow-orange-900/50 gap-2"
            >
              <Sparkles className="w-5 h-5" />
              Готовить!
            </Button>
          </motion.div>
        )}

        {gameState === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center text-amber-200 relative z-10"
          >
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="text-7xl mb-4"
            >
              👨‍🍳
            </motion.div>
            <Loader2 className="w-8 h-8 animate-spin mb-2" />
            <p className="text-amber-200/80">Шеф готовит рецепт...</p>
          </motion.div>
        )}

        {gameState === "playing" && sentence && (
          <motion.div
            key="playing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex flex-col min-h-0 p-4 sm:p-6 relative z-10"
          >
            {/* HUD */}
            <div className="flex items-center mb-2 pr-24">
              <div className="text-xs text-amber-300/60 uppercase tracking-widest">
                Блюдо {sentenceIdx + 1}/{sentences.length}
              </div>
            </div>


            {/* Sentence card */}
            <div className="bg-amber-950/50 border border-amber-700/40 rounded-2xl p-3 mb-3 text-center backdrop-blur">
              <div className="text-[10px] text-amber-300/60 uppercase tracking-widest mb-1">
                Переведи и собери
              </div>
              <div className="text-lg sm:text-xl text-amber-100 font-serif italic">
                «{sentence.original}»
              </div>
            </div>

            {/* Game area */}
            <div ref={gameAreaRef} className="flex-1 flex flex-col gap-1 min-h-0 relative">
              {/* Ingredients */}
              <div
                ref={ingredientsAreaRef}
                className="relative flex-1 rounded-t-2xl border border-b-0 border-amber-800/30 bg-gradient-to-b from-amber-950/40 to-amber-900/20 min-h-[120px] touch-none"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(0deg, rgba(139,90,43,0.05) 0px, rgba(139,90,43,0.05) 1px, transparent 1px, transparent 18px)",
                }}
              >
                {sentence.words.map((word, i) => {
                  if (dropped.includes(i)) return null;
                  const pos = positions[i];
                  if (!pos) return null;
                  const emoji = INGREDIENT_EMOJIS[i % INGREDIENT_EMOJIS.length];
                  return (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                        width: `clamp(6.75rem, ${pos.cellW}%, 10.5rem)`,
                        transform: "translate(-50%, -50%)",
                        padding: "0 6px",
                        zIndex: dragging === i ? 100 : Math.max(10, Math.round(100 - pos.y)),
                        touchAction: "none",
                      }}
                      className="select-none touch-none"
                    >
                      <motion.div
                        drag
                        dragConstraints={gameAreaRef}
                        dragElastic={0.1}
                        dragMomentum={false}
                        dragSnapToOrigin
                        style={{ touchAction: "none" }}
                        onDragStart={() => onDrag(i)}
                        onDrag={(event, info) => {
                          const pt = getEventClientPoint(event) ?? {
                            x: info.point.x - window.scrollX,
                            y: info.point.y - window.scrollY,
                          };
                          setHoverPot(isOverPotPoint(pt.x, pt.y));
                        }}
                        onDragEnd={(event, info) => {
                          onDrag(null);
                          setHoverPot(false);
                          const pt = getEventClientPoint(event) ?? {
                            x: info.point.x - window.scrollX,
                            y: info.point.y - window.scrollY,
                          };
                          if (isOverPotPoint(pt.x, pt.y)) {
                            onDrop(i);
                          }
                        }}
                        animate={{
                          y: [0, -5, 0],
                          rotate: [-1.5, 1.5, -1.5],
                        }}
                        transition={{
                          duration: 2.6 + (i % 3) * 0.4,
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: i * 0.18,
                        }}
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.96 }}
                        className="cursor-grab active:cursor-grabbing flex flex-col items-center gap-1 rounded-xl px-1 py-1"
                      >
                        <div className="relative z-0 text-3xl sm:text-4xl md:text-[2.75rem] drop-shadow-[0_4px_10px_rgba(0,0,0,0.7)] leading-none pointer-events-none">
                          {emoji}
                        </div>
                        <div className="relative z-10 w-full min-w-0 px-2 py-1 rounded-lg bg-gradient-to-b from-amber-50 to-amber-200 border border-amber-700/60 text-amber-900 text-[11px] sm:text-xs font-bold shadow-md text-center leading-tight whitespace-normal break-words hyphens-auto pointer-events-none">
                          {word}
                        </div>
                      </motion.div>
                    </div>
                  );
                })}
              </div>

              {dropped.length === 0 && !success && (
                <div className="text-center py-0">
                  <span className="inline-block text-[10px] sm:text-xs text-amber-200/80 uppercase tracking-widest">
                    Бросай ингредиенты сюда
                  </span>
                </div>
              )}
              {/* Pot drop zone */}
              <motion.div
                ref={potRef}
                animate={shake ? { x: [-8, 8, -6, 6, -3, 3, 0], scale: 1 } : { x: 0, scale: hoverPot ? 1.03 : 1 }}
                transition={{ duration: shake ? 0.5 : 0.2 }}
                className={cn(
                  "relative rounded-b-2xl border-2 border-t-0 border-dashed transition-colors overflow-hidden h-[160px] sm:h-[180px] flex-shrink-0",
                  shake
                    ? "border-red-500/70 bg-red-900/20"
                    : success
                    ? "border-green-400/70 bg-green-900/20 shadow-[0_0_40px_rgba(74,222,128,0.4)_inset]"
                    : hoverPot
                    ? "border-amber-300/90 bg-amber-700/30 shadow-[0_0_40px_rgba(251,191,36,0.5)_inset]"
                    : "border-amber-700/40 bg-amber-950/40"
                )}
              >
                {/* Steam wisps rising from the pot */}
                {bubbles.map((b) => {
                  const size = 8 + ((b.id * 7) % 10);
                  return (
                    <motion.div
                      key={b.id}
                      initial={{ opacity: 0.6, y: 0, scale: 0.6 }}
                      animate={{ opacity: 0, y: -110, scale: 2.4 }}
                      transition={{ duration: 2.0, ease: "easeOut" }}
                      style={{ left: `${b.x}%`, bottom: "55%", width: size, height: size }}
                      className="absolute rounded-full bg-amber-100/50 blur-[2px]"
                    />
                  );
                })}

                {/* Boil bubbles on the soup surface */}
                {bubbles.slice(-6).map((b) => {
                  const size = 4 + ((b.id * 5) % 8);
                  return (
                    <motion.div
                      key={`boil-${b.id}`}
                      initial={{ opacity: 0.9, scale: 0 }}
                      animate={{ opacity: 0, scale: 1.6 }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                      style={{ left: `${20 + ((b.id * 11) % 60)}%`, bottom: "44%", width: size, height: size }}
                      className="absolute rounded-full bg-yellow-100/80 shadow-[0_0_8px_rgba(255,224,130,0.7)]"
                    />
                  );
                })}

                {/* Cartoon pot — fills bottom of drop zone */}
                <img
                  src={potImage}
                  alt="Кастрюля с супом"
                  loading="lazy"
                  className="absolute left-1/2 -translate-x-1/2 bottom-0 h-[110%] w-auto object-contain object-bottom pointer-events-none drop-shadow-[0_10px_15px_rgba(0,0,0,0.5)] select-none"
                />

                {/* Dropped words */}
                <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-2 justify-center">
                  <AnimatePresence>
                    {dropped.map((idx, pos) => (
                      <motion.div
                        key={`${idx}-${pos}`}
                        initial={{ scale: 0, y: -40, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 280, damping: 18 }}
                        className="px-3 py-1 rounded-lg bg-amber-100/95 border border-amber-700/60 text-amber-900 text-sm font-semibold shadow-md"
                      >
                        {sentence.words[idx]}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>

              </motion.div>
            </div>

            {/* Feedback */}
            <div className="mt-2 min-h-[28px] flex items-center justify-center">
              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    key="err"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="px-4 py-1.5 rounded-lg bg-red-900/40 border border-red-500/40 text-red-200 text-sm"
                  >
                    ✗ {error}
                  </motion.div>
                )}
                {success && !sentence.dish && (
                  <motion.div
                    key="ok"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex items-center gap-3"
                  >
                    <Button
                      onClick={onNext}
                      className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-bold gap-2 shadow-lg shadow-green-900/50"
                    >
                      <Sparkles className="w-4 h-4" />
                      {sentenceIdx + 1 >= sentences.length ? "Завершить" : "Следующее блюдо"}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Cultural dish reveal overlay */}
            <AnimatePresence>
              {success && sentence.dish && (
                <motion.div
                  key="dish-reveal"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-sm"
                >
                  <motion.div
                    initial={{ scale: 0.85, y: 30, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 220, damping: 22 }}
                    className="relative w-full max-w-md bg-gradient-to-b from-amber-50 to-amber-100 rounded-3xl shadow-2xl border-4 border-amber-300 overflow-hidden"
                  >
                    <div className="px-5 pt-5 pb-3 text-center">
                      <div className="text-2xl sm:text-3xl font-black bg-gradient-to-r from-orange-600 via-amber-600 to-red-600 bg-clip-text text-transparent">
                        Ухты! Ты приготовил
                      </div>
                      <div className="mt-1 text-3xl sm:text-4xl font-black text-amber-900 leading-tight" lang={sentence.dish.wikipediaTitle ? undefined : undefined}>
                        {sentence.dish.name}
                      </div>
                    </div>

                    <div className="mx-5 rounded-2xl overflow-hidden bg-amber-200/60 border border-amber-300 aspect-[4/3] flex items-center justify-center">
                      {dishLoading ? (
                        <Loader2 className="w-8 h-8 animate-spin text-amber-700" />
                      ) : dishImage ? (
                        <img
                          src={dishImage}
                          alt={sentence.dish.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                          onError={() => setDishImage(null)}
                        />
                      ) : (
                        <div className="flex flex-col items-center text-amber-700/80 p-4 text-center gap-2">
                          <ChefHat className="w-10 h-10" />
                          <p className="text-xs">Фото не нашлось, но блюдо настоящее!</p>
                        </div>
                      )}
                    </div>

                    {sentence.dish.description && (
                      <p className="px-5 pt-3 text-sm text-amber-900/80 text-center italic">
                        {sentence.dish.description}
                      </p>
                    )}

                    <div className="p-5 flex justify-center">
                      <Button
                        size="lg"
                        onClick={onNext}
                        className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 hover:from-orange-600 hover:via-amber-600 hover:to-yellow-600 text-white font-bold gap-2 shadow-lg shadow-orange-900/40 px-8"
                      >
                        <Sparkles className="w-5 h-5" />
                        {sentenceIdx + 1 >= sentences.length ? "Завершить" : "Следующее блюдо"}
                      </Button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {gameState === "gameover" && (
          <motion.div
            key="end"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex-1 flex flex-col items-center justify-center p-8 text-center relative z-10"
          >
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", delay: 0.1 }}
            >
              <Trophy className="w-20 h-20 text-amber-400 mb-4 drop-shadow-[0_0_30px_rgba(251,191,36,0.6)]" />
            </motion.div>
            <h2 className="text-4xl font-black bg-gradient-to-r from-amber-300 to-yellow-200 bg-clip-text text-transparent mb-2">
              СУП ГОТОВ!
            </h2>
            <p className="text-amber-200/70 mb-6">Все блюда приготовлены!</p>
            <div className="bg-amber-900/30 border border-amber-700/40 rounded-2xl px-8 py-4 mb-6 backdrop-blur">
              <div className="flex items-center gap-3 justify-center">
                <Star className="w-7 h-7 text-amber-300 fill-amber-300" />
                <span className="text-3xl font-black text-amber-100">{score}</span>
                <span className="text-amber-300/70">очков</span>
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={onRestart}
                className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Ещё раз
              </Button>
              <Button
                onClick={onClose}
                className="bg-amber-100 text-amber-950 hover:bg-amber-200 border-0 font-semibold shadow-md"
              >
                Закрыть
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
