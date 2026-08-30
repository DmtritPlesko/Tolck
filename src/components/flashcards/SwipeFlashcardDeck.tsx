import { useRef, useState } from "react";
import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo, animate } from "framer-motion";
import { RotateCw, Lightbulb, Check, BookOpen, Undo2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const hapticTick = () => {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(12);
    }
  } catch {
    /* noop */
  }
};

export interface SwipeCardData {
  id?: string;
  front: string;
  back: string;
  hint?: string;
  transcription?: string | null;
}

interface Props {
  cards: SwipeCardData[];
  onSwipe?: (card: SwipeCardData, direction: "left" | "right", index: number) => void;
  onUndo?: (card: SwipeCardData, direction: "left" | "right", index: number) => void;
  onComplete?: () => void;
  header?: React.ReactNode;
}

const SWIPE_THRESHOLD = 70;
const VELOCITY_THRESHOLD = 320;

interface CardViewProps {
  card: SwipeCardData;
  onCommit: (dir: 1 | -1) => void;
  initialFromDir?: 0 | 1 | -1;
}

function TopCard({ card, onCommit, initialFromDir = 0 }: CardViewProps) {
  const [flipped, setFlipped] = useState(false);
  const [exitDir, setExitDir] = useState<0 | 1 | -1>(0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-16, 0, 16]);
  const borderColor = useTransform(
    x,
    [-120, 0, 120],
    ["hsl(24 95% 55%)", "hsl(var(--border))", "hsl(158 64% 52%)"]
  );
  const bgTint = useTransform(
    x,
    [-140, -30, 0, 30, 140],
    [
      "hsl(24 95% 55% / 0.14)",
      "hsl(24 95% 55% / 0.03)",
      "hsl(0 0% 100% / 0)",
      "hsl(158 64% 52% / 0.03)",
      "hsl(158 64% 52% / 0.14)",
    ]
  );
  const knowBadgeOpacity = useTransform(x, [20, 110], [0, 1]);
  const learnBadgeOpacity = useTransform(x, [-110, -20], [1, 0]);
  const knowBadgeScale = useTransform(x, [20, 140], [0.85, 1.05]);
  const learnBadgeScale = useTransform(x, [-140, -20], [1.05, 0.85]);

  const pressRef = useRef<{ x: number; y: number; t: number; moved: boolean } | null>(null);
  const hapticFiredRef = useRef(false);

  const commit = (dir: 1 | -1) => {
    if (exitDir !== 0) return;
    hapticTick();
    setExitDir(dir);
    onCommit(dir);
  };

  const handleDrag = (_: unknown, info: PanInfo) => {
    if (!hapticFiredRef.current && Math.abs(info.offset.x) > SWIPE_THRESHOLD) {
      hapticFiredRef.current = true;
      hapticTick();
    } else if (hapticFiredRef.current && Math.abs(info.offset.x) < SWIPE_THRESHOLD - 15) {
      hapticFiredRef.current = false;
    }
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    hapticFiredRef.current = false;
    if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > VELOCITY_THRESHOLD) {
      commit(1);
    } else if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -VELOCITY_THRESHOLD) {
      commit(-1);
    } else {
      animate(x, 0, { type: "spring", stiffness: 500, damping: 32 });
      animate(y, 0, { type: "spring", stiffness: 500, damping: 32 });
    }
  };

  return (
    <motion.div
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      style={{
        x,
        y,
        rotate,
        touchAction: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
        WebkitTouchCallout: "none",
        willChange: "transform",
      }}
      drag={exitDir === 0}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={{ left: 1, right: 1, top: 0.15, bottom: 0.15 }}
      dragMomentum={false}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      onPointerDown={(e) => {
        pressRef.current = { x: e.clientX, y: e.clientY, t: Date.now(), moved: false };
      }}
      onPointerMove={(e) => {
        if (!pressRef.current) return;
        const dx = e.clientX - pressRef.current.x;
        const dy = e.clientY - pressRef.current.y;
        if (Math.hypot(dx, dy) > 6) pressRef.current.moved = true;
      }}
      onPointerUp={() => {
        const p = pressRef.current;
        pressRef.current = null;
        if (!p) return;
        const dt = Date.now() - p.t;
        if (!p.moved && dt < 350 && exitDir === 0) {
          setFlipped((f) => !f);
        }
      }}
      onPointerCancel={() => {
        pressRef.current = null;
      }}
      initial={
        initialFromDir !== 0
          ? { x: initialFromDir * 700, rotate: initialFromDir * 22, opacity: 0, scale: 0.96 }
          : { scale: 0.96, opacity: 0, y: 8 }
      }
      animate={
        exitDir === 0
          ? { scale: 1, opacity: 1, x: 0, y: 0, rotate: 0 }
          : { x: exitDir * 700, rotate: exitDir * 24, opacity: 0 }
      }
      exit={{ opacity: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
    >
      <motion.div
        className="relative w-full h-full"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.45, ease: "easeInOut" }}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* Front */}
        <motion.div
          className="absolute inset-0 rounded-3xl bg-card shadow-2xl p-6 flex flex-col border-2 overflow-hidden"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            borderColor: borderColor as unknown as string,
          }}
        >
          <motion.div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: bgTint as unknown as string }} />

          <motion.div
            className="absolute top-5 left-5 z-10 pointer-events-none flex items-center gap-1.5 rounded-xl border-2 border-orange-500 bg-orange-500/15 backdrop-blur px-3 py-1.5 -rotate-12"
            style={{ opacity: learnBadgeOpacity, scale: learnBadgeScale }}
          >
            <BookOpen className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-extrabold tracking-wider text-orange-500">УЧУ</span>
          </motion.div>
          <motion.div
            className="absolute top-5 right-5 z-10 pointer-events-none flex items-center gap-1.5 rounded-xl border-2 border-emerald-500 bg-emerald-500/15 backdrop-blur px-3 py-1.5 rotate-12"
            style={{ opacity: knowBadgeOpacity, scale: knowBadgeScale }}
          >
            <span className="text-sm font-extrabold tracking-wider text-emerald-600">ЗНАЮ</span>
            <Check className="w-4 h-4 text-emerald-600" />
          </motion.div>

          <div className="relative flex justify-between items-start text-xs text-muted-foreground">
            <span className="font-semibold tracking-wider">A</span>
            <RotateCw className="w-3.5 h-3.5 opacity-50" />
          </div>
          <div className="relative flex-1 flex flex-col items-center justify-center text-center px-2 gap-3">
            <p className="text-3xl font-bold leading-tight break-words text-foreground">
              {card.front}
            </p>
            {card.transcription && (
              <p className="text-sm text-muted-foreground">[{card.transcription}]</p>
            )}
          </div>
          <p className="relative text-center text-[11px] text-muted-foreground">
            Нажмите — перевернуть · смахните ← / →
          </p>
        </motion.div>

        {/* Back */}
        <motion.div
          className="absolute inset-0 rounded-3xl bg-card shadow-2xl p-6 flex flex-col border-2 overflow-hidden"
          style={{
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
            borderColor: borderColor as unknown as string,
          }}
        >
          <motion.div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: bgTint as unknown as string }} />

          <div className="relative flex justify-between items-start text-xs text-muted-foreground">
            <span className="font-semibold tracking-wider">B</span>
            <RotateCw className="w-3.5 h-3.5 opacity-50" />
          </div>
          <div className="relative flex-1 flex flex-col items-center justify-center text-center px-2 gap-3">
            <p className="text-2xl font-semibold leading-tight break-words text-foreground">
              {card.back}
            </p>
            {card.hint && (
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <Lightbulb className="w-3 h-3" />
                {card.hint}
              </p>
            )}
          </div>
          <p className="relative text-center text-[11px] text-muted-foreground">
            Смахните ← «Пока изучаю» или → «Знаю»
          </p>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

interface HistoryEntry {
  index: number;
  direction: "left" | "right";
}

export function SwipeFlashcardDeck({ cards, onSwipe, onUndo, onComplete, header }: Props) {
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [undoDir, setUndoDir] = useState<0 | 1 | -1>(0);

  if (cards.length === 0) {
    return <p className="text-center text-muted-foreground py-8">Нет карточек</p>;
  }

  const learnCount = history.filter((h) => h.direction === "left").length;
  const knowCount = history.filter((h) => h.direction === "right").length;

  const current = cards[index];
  const next = cards[index + 1];

  const handleCommit = (dir: 1 | -1) => {
    const direction: "left" | "right" = dir === 1 ? "right" : "left";
    onSwipe?.(current, direction, index);
    const committedIndex = index;
    window.setTimeout(() => {
      setHistory((h) => [...h, { index: committedIndex, direction }]);
      setUndoDir(0);
      if (committedIndex + 1 >= cards.length) {
        onComplete?.();
      } else {
        setIndex((i) => i + 1);
      }
    }, 260);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    onUndo?.(cards[last.index], last.direction, last.index);
    setHistory((h) => h.slice(0, -1));
    setUndoDir(last.direction === "right" ? 1 : -1);
    setIndex(last.index);
  };

  return (
    <div className="space-y-4 text-foreground select-none">
      {header ?? (
        <div className="flex items-center justify-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground bg-muted rounded-full px-3 py-1">
            {Math.min(index + 1, cards.length)} / {cards.length}
          </span>
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="flex items-center gap-1 text-xs font-semibold rounded-full px-3 py-1 border border-border bg-background hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" /> Отменить
          </button>
        </div>
      )}

      <TooltipProvider delayDuration={150}>
        <div className="flex items-center justify-between px-1 text-xs font-semibold">
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="flex items-center gap-1.5 rounded-full border-2 border-orange-400 text-orange-500 px-3 py-1 bg-orange-50 dark:bg-orange-500/10 cursor-help">
                <BookOpen className="w-3.5 h-3.5" /> Пока изучаю
                <span className="ml-1 min-w-[1.25rem] text-center rounded-full bg-orange-500 text-white px-1.5 py-0.5 text-[10px]">
                  {learnCount}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[220px] text-center">
              Слово добавится в личный словарь и будет чаще показываться при повторении
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <span className="flex items-center gap-1.5 rounded-full border-2 border-emerald-400 text-emerald-600 px-3 py-1 bg-emerald-50 dark:bg-emerald-500/10 cursor-help">
                <span className="min-w-[1.25rem] text-center rounded-full bg-emerald-500 text-white px-1.5 py-0.5 text-[10px]">
                  {knowCount}
                </span>
                Знаю <Check className="w-3.5 h-3.5" />
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[180px] text-center">
              Идти дальше
            </TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>

      <div
        className="relative mx-auto w-full max-w-sm"
        style={{
          height: "min(460px, max(300px, calc(100dvh - 300px)))",
          perspective: 1200,
        }}
      >
        {next && (
          <div className="absolute inset-0 rounded-3xl border border-border bg-card shadow-md scale-[0.94] translate-y-3 opacity-70 pointer-events-none" />
        )}

        <AnimatePresence mode="wait">
          <TopCard key={index + "-" + history.length} card={current} onCommit={handleCommit} initialFromDir={undoDir} />
        </AnimatePresence>
      </div>
    </div>
  );
}
