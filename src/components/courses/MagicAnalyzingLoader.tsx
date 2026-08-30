import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Wand2, BookOpen, Globe, Brain, Feather, Compass } from "lucide-react";

const PHRASES = [
  { icon: Compass, text: "Собираю экспедицию за словами…" },
  { icon: Globe, text: "Определяю язык и его характер…" },
  { icon: Brain, text: "Читаю смыслы между строк…" },
  { icon: Feather, text: "Записываю переводы каллиграфией…" },
  { icon: BookOpen, text: "Расставляю слова по полочкам…" },
  { icon: Wand2, text: "Добавляю щепотку магии ✨" },
  { icon: Sparkles, text: "Почти готово — ТОЛКЪ колдует…" },
];

// Glyphs from many world scripts
const GLYPHS = [
  "あ", "い", "う", "漢", "字", "日", "本",
  "한", "글", "네",
  "А", "Б", "Ж", "Я", "ë",
  "A", "R", "W", "&",
  "α", "β", "Ω", "λ",
  "א", "ש", "ת",
  "ا", "ب", "م", "ش",
  "ह", "क", "म",
  "ก", "ข", "อ",
  "ñ", "ç", "ü", "ø", "æ",
  "ᚠ", "ᚱ", "ᚷ",
  "☯", "✧", "❋",
];

interface FloatingGlyph {
  char: string;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  rotate: number;
  color: string;
}

const COLORS = [
  "text-primary/70",
  "text-fuchsia-500/70",
  "text-sky-500/70",
  "text-violet-500/70",
  "text-amber-500/70",
  "text-emerald-500/70",
];

const buildGlyphs = (count: number): FloatingGlyph[] =>
  Array.from({ length: count }).map((_, i) => ({
    char: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: 20 + Math.random() * 34,
    duration: 5 + Math.random() * 5,
    delay: Math.random() * 4,
    rotate: (Math.random() - 0.5) * 40,
    color: COLORS[i % COLORS.length],
  }));

export const MagicAnalyzingLoader = () => {
  const [i, setI] = useState(0);
  const glyphs = useMemo(() => buildGlyphs(28), []);

  useEffect(() => {
    const t = setInterval(() => setI((p) => (p + 1) % PHRASES.length), 2200);
    return () => clearInterval(t);
  }, []);

  const { icon: Icon, text } = PHRASES[i];
  const progress = ((i + 1) / PHRASES.length) * 100;

  return (
    <>
      {/* Floating glyphs — absolute background layer for the dialog body */}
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
              opacity: [0, 0.5, 0.5, 0],
              scale: [0.4, 1, 1, 0.6],
              y: [0, -40, -70, -100],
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

      {/* Central emblem + progress — sits on top of the floating letters */}
      <div className="relative flex flex-col items-center justify-center gap-5 py-10">
        <div className="relative w-28 h-28">
          {/* Halo */}
          <motion.div
            className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/40 via-fuchsia-400/30 to-sky-400/40 blur-2xl"
            animate={{ scale: [1, 1.3, 1], opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
          {/* Orbiting sparkles */}
          <motion.div
            className="absolute inset-0"
            animate={{ rotate: 360 }}
            transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
          >
            {[0, 60, 120, 180, 240, 300].map((deg, idx) => (
              <div
                key={deg}
                className="absolute inset-0"
                style={{ transform: `rotate(${deg}deg)` }}
              >
                <motion.div
                  className="absolute left-1/2 -translate-x-1/2 -top-1"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1.6, repeat: Infinity, delay: idx * 0.15 }}
                >
                  <Sparkles className="w-3 h-3 text-primary" />
                </motion.div>
              </div>
            ))}
          </motion.div>
          {/* Emblem */}
          <div className="absolute inset-0 flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={i}
                initial={{ scale: 0.6, opacity: 0, rotate: -20 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                exit={{ scale: 0.6, opacity: 0, rotate: 20 }}
                transition={{ type: "spring", stiffness: 220, damping: 14 }}
                className="p-4 rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 shadow-xl shadow-primary/30"
              >
                <Icon className="w-8 h-8 text-white" />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.p
            key={text}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35 }}
            className="text-center text-base sm:text-lg font-semibold bg-gradient-to-r from-primary via-fuchsia-500 to-sky-500 bg-clip-text text-transparent px-4"
          >
            {text}
          </motion.p>
        </AnimatePresence>

        {/* Real progress bar tied to step */}
        <div className="w-full max-w-xs h-1.5 rounded-full bg-muted/60 overflow-hidden backdrop-blur-sm">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary via-fuchsia-500 to-sky-500"
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Шаг {i + 1} из {PHRASES.length}
        </p>
      </div>
    </>
  );
};
