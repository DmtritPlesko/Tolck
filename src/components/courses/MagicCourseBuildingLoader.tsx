import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  BookOpen,
  Star,
  Feather,
  Target,
  Wand2,
  Compass,
  Music,
} from "lucide-react";

const PHRASES = [
  { icon: Compass, text: "Прокладываю маршрут обучения…" },
  { icon: BookOpen, text: "Раскладываю слова по урокам…" },
  { icon: Feather, text: "Пишу примеры и подсказки…" },
  { icon: Target, text: "Выстраиваю прогрессию сложности…" },
  { icon: Music, text: "Настраиваю ритм повторений…" },
  { icon: Wand2, text: "Соединяю уроки волшебной нитью ✨" },
  { icon: Sparkles, text: "Почти готово — ТОЛКЪ колдует…" },
];

const GLYPHS = [
  "あ", "漢", "字", "한", "글",
  "А", "Б", "Ж", "Я",
  "A", "R", "W",
  "α", "β", "Ω", "λ",
  "א", "ש", "ا", "ب", "ش",
  "ह", "क", "ก", "อ",
  "ñ", "ø", "æ",
  "ᚠ", "ᚱ", "✧", "❋",
];

const GLYPH_COLORS = [
  "text-amber-500/60",
  "text-sky-500/60",
  "text-orange-500/60",
  "text-yellow-500/60",
  "text-blue-500/60",
];

const buildGlyphs = (count: number) =>
  Array.from({ length: count }).map((_, i) => ({
    char: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: 18 + Math.random() * 26,
    duration: 5 + Math.random() * 5,
    delay: Math.random() * 4,
    rotate: (Math.random() - 0.5) * 40,
    color: GLYPH_COLORS[i % GLYPH_COLORS.length],
  }));

// Yellow / blue / orange, like the real lesson map
const NODE_STYLES = [
  {
    bg: "bg-gradient-to-br from-amber-300 to-yellow-500",
    ring: "ring-yellow-200",
    shadow: "shadow-yellow-400/50",
    glow: "bg-yellow-300/50",
    stroke: "#facc15",
  },
  {
    bg: "bg-gradient-to-br from-sky-400 to-blue-600",
    ring: "ring-sky-200",
    shadow: "shadow-blue-500/50",
    glow: "bg-sky-400/50",
    stroke: "#3b82f6",
  },
  {
    bg: "bg-gradient-to-br from-orange-400 to-orange-600",
    ring: "ring-orange-200",
    shadow: "shadow-orange-500/50",
    glow: "bg-orange-400/50",
    stroke: "#f97316",
  },
];

const NODE_ICONS = [BookOpen, Star, Feather, Target, Music, Wand2, Sparkles, Compass];

interface Props {
  /** how many lesson nodes to animate on the map */
  lessonCount?: number;
  /** compact layout — smaller nodes and tighter spacing (for use inside dialogs) */
  compact?: boolean;
  /** size preset: sm = compact, md = medium (10–15% bigger than compact), lg = full */
  size?: "sm" | "md" | "lg";
}

export const MagicCourseBuildingLoader = ({ lessonCount = 4, compact = false, size }: Props) => {
  const preset = size || (compact ? "sm" : "lg");
  const count = Math.max(2, Math.min(8, lessonCount));
  const glyphs = useMemo(() => buildGlyphs(preset === "sm" ? 14 : preset === "md" ? 16 : 22), [preset]);


  const [phraseIdx, setPhraseIdx] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setPhraseIdx((p) => (p + 1) % PHRASES.length), 2200);
    return () => clearInterval(t);
  }, []);

  // Reveal lessons top → bottom, then loop
  useEffect(() => {
    setVisibleCount(0);
    let step = 0;
    const reveal = setInterval(() => {
      step += 1;
      if (step > count) {
        clearInterval(reveal);
        setTimeout(() => setCycle((c) => c + 1), 1600);
      } else {
        setVisibleCount(step);
      }
    }, 750);
    return () => clearInterval(reveal);
  }, [count, cycle]);

  const { text } = PHRASES[phraseIdx];
  const progress = Math.min(100, (visibleCount / count) * 100);

  // Zigzag positions in a 100-wide viewBox, spaced vertically.
  // Nodes alternate left/right around the center.
  const ROW_H = preset === "sm" ? 58 : preset === "md" ? 66 : 90; // px per row for outer container
  const nodes = Array.from({ length: count }).map((_, i) => {
    const isEven = i % 2 === 0;
    // horizontal offset alternates; first node slightly left
    const x = isEven ? 30 : 70;
    return { x, i };
  });


  const pathD = nodes
    .slice(0, -1)
    .map((n, i) => {
      const next = nodes[i + 1];
      const y1 = 30 + i * ROW_H;
      const y2 = 30 + (i + 1) * ROW_H;
      const c1x = n.x;
      const c1y = y1 + ROW_H * 0.55;
      const c2x = next.x;
      const c2y = y2 - ROW_H * 0.55;
      return `${i === 0 ? "M" : "L"} ${n.x} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${next.x} ${y2}`;
    })
    .join(" ");

  return (
    <>
      {/* Floating glyphs background */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {glyphs.map((g, idx) => (
          <motion.span
            key={idx}
            className={`absolute font-bold select-none ${g.color}`}
            style={{
              left: `${g.x}%`,
              top: `${g.y}%`,
              fontSize: g.size,
              filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.08))",
            }}
            initial={{ opacity: 0, scale: 0.4, rotate: g.rotate }}
            animate={{
              opacity: [0, 0.45, 0.45, 0],
              scale: [0.4, 1, 1, 0.6],
              y: [0, -30, -60, -90],
              rotate: [g.rotate, g.rotate + 15, g.rotate - 10, g.rotate],
            }}
            transition={{
              duration: g.duration,
              delay: g.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            {g.char}
          </motion.span>
        ))}
      </div>

      <div className={`relative flex flex-col items-center ${preset === "sm" ? "gap-2 py-1" : preset === "md" ? "gap-3 py-3" : "gap-4 py-4"}`}>
        {/* Phrase */}
        <AnimatePresence mode="wait">
          <motion.p
            key={text}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
            className={`text-center font-semibold bg-gradient-to-r from-yellow-500 via-orange-500 to-blue-600 bg-clip-text text-transparent px-4 ${preset === "sm" ? "text-sm" : preset === "md" ? "text-base" : "text-base sm:text-lg"}`}
          >
            {text}
          </motion.p>
        </AnimatePresence>

        {/* Lesson map — vertical zigzag like the real path */}
        <div
          className="relative w-full max-w-md mx-auto"
          style={{ height: count * ROW_H + 40 }}
        >
          {/* Winding connector path */}
          <svg
            className="absolute inset-0 w-full h-full"
            viewBox={`0 0 100 ${count * ROW_H + 40}`}
            preserveAspectRatio="none"
          >
            <motion.path
              key={`${cycle}-path`}
              d={pathD}
              fill="none"
              stroke="hsl(var(--secondary))"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{
                pathLength: Math.max(0, (visibleCount - 1) / Math.max(1, count - 1)),
                opacity: visibleCount > 1 ? 0.95 : 0,
              }}
              transition={{ duration: 0.8, ease: "easeInOut" }}
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Nodes */}
          {nodes.map((n) => {
            const style = NODE_STYLES[n.i % NODE_STYLES.length];
            const Icon = NODE_ICONS[n.i % NODE_ICONS.length];
            const isVisible = n.i < visibleCount;
            const top = 30 + n.i * ROW_H;
            return (
              <motion.div
                key={`${cycle}-n-${n.i}`}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${n.x}%`, top }}
                initial={{ scale: 0, opacity: 0, y: -20 }}
                animate={{
                  scale: isVisible ? 1 : 0,
                  opacity: isVisible ? 1 : 0,
                  y: isVisible ? 0 : -20,
                }}
                transition={{ type: "spring", stiffness: 260, damping: 16 }}
              >
                <div className="relative">
                  <motion.div
                    className={`absolute inset-0 rounded-full ${style.glow} blur-xl`}
                    animate={
                      isVisible
                        ? { scale: [1, 1.4, 1], opacity: [0.4, 0.85, 0.4] }
                        : { opacity: 0 }
                    }
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                  <div
                    className={`relative rounded-full ${style.bg} shadow-xl ${style.shadow} flex items-center justify-center ring-4 ${style.ring} ring-offset-2 ring-offset-transparent ${preset === "sm" ? "w-11 h-11" : preset === "md" ? "w-12 h-12 sm:w-14 sm:h-14" : "w-16 h-16 sm:w-20 sm:h-20"}`}
                  >
                    <Icon className={`text-white drop-shadow ${preset === "sm" ? "w-5 h-5" : preset === "md" ? "w-6 h-6 sm:w-7 sm:h-7" : "w-7 h-7 sm:w-9 sm:h-9"}`} />
                  </div>
                  {/* Number badge */}
                  <div className={`absolute -top-1 -right-1 bg-white dark:bg-background rounded-full shadow-md flex items-center justify-center font-bold text-foreground border-2 border-muted ${preset === "sm" ? "w-5 h-5 text-[10px]" : preset === "md" ? "w-6 h-6 sm:w-7 sm:h-7 text-xs sm:text-sm" : "w-6 h-6 sm:w-7 sm:h-7 text-xs sm:text-sm"}`}>
                    {n.i + 1}
                  </div>

                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Progress bar */}
        <div className="w-full max-w-xs h-1.5 rounded-full bg-muted/60 overflow-hidden backdrop-blur-sm">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-yellow-400 via-orange-500 to-blue-600"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Уроков на карте: {visibleCount} из {count}
        </p>
      </div>
    </>
  );
};
