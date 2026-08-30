import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SoupGameContent, type SoupSentence } from "@/components/courses/SoupGame";
import { TicTacToeInline, type TTTWord } from "@/components/home/TicTacToeInline";
import kitchenBg from "@/assets/games/soup-kitchen-bg.jpg";

const CONFETTI_COLORS = ["#FF6B6B", "#4ECDC4", "#FFE66D", "#95E1D3", "#F38181", "#AA96DA", "#FCBAD3", "#A8D8EA"];

function ConfettiBurst() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 0.3,
        duration: 1.8 + Math.random() * 1.4,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        size: 6 + Math.random() * 10,
        rotation: Math.random() * 360,
        round: Math.random() > 0.5,
      })),
    []
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-[100]">
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ x: `${p.x}%`, y: "-10%", rotate: 0, opacity: 1 }}
          animate={{ y: "110%", rotate: p.rotation + 720, opacity: [1, 1, 0] }}
          transition={{ duration: p.duration, delay: p.delay, ease: "easeOut" }}
          className="absolute"
          style={{ width: p.size, height: p.size, backgroundColor: p.color, borderRadius: p.round ? "50%" : "2px" }}
        />
      ))}
    </div>
  );
}

/**
 * Homepage "Try it yourself" — REAL Soup Translator (via SoupGameContent) +
 * REAL TicTacToe (via TicTacToeInline), all inside a single bounded card that
 * never goes fullscreen. Auto-advances soup → ttt → done. Nothing is cached.
 */

type Stage = "soup" | "ttt";

const DEMO_SENTENCE: SoupSentence = {
  original: "Мне нравится этот язык",
  words: ["I", "like", "this", "language"],
};

const TTT_WORDS: TTTWord[] = [
  { id: "w1", word: "like", translation: "нравиться" },
  { id: "w2", word: "language", translation: "язык" },
  { id: "w3", word: "this", translation: "этот" },
  { id: "w4", word: "learn", translation: "учить" },
  { id: "w5", word: "speak", translation: "говорить" },
  { id: "w6", word: "read", translation: "читать" },
  { id: "w7", word: "write", translation: "писать" },
  { id: "w8", word: "know", translation: "знать" },
  { id: "w9", word: "hello", translation: "привет" },
];

export function TryItYourself() {
  const [stage, setStage] = useState<Stage>("soup");
  const [tttKey, setTttKey] = useState(0); // remount to restart TTT
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const triggerConfetti = () => {
    setConfettiKey((k) => k + 1);
    setShowConfetti(true);
    setTimeout(() => setShowConfetti(false), 3200);
  };

  // ---------- SOUP state (drives SoupGameContent directly) ----------
  const [dropped, setDropped] = useState<number[]>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const [shake, setShake] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bubbles, setBubbles] = useState<{ id: number; x: number; born: number }[]>([]);
  const bubbleId = useRef(0);

  const sentences = useMemo(() => [DEMO_SENTENCE], []);
  const sentence = sentences[0];

  const positions = useMemo(() => {
    const total = sentence.words.length;
    const cols = total <= 2 ? total : total <= 4 ? 2 : total <= 6 ? 3 : total <= 9 ? 3 : 4;
    const rows = Math.ceil(total / cols);
    return sentence.words.map((_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 6 + ((col + 0.5) / cols) * 88;
      const y = 8 + ((row + 0.5) / rows) * 84;
      return { x, y, cellW: 88 / cols, cellH: 84 / rows };
    });
  }, [sentence]);

  useEffect(() => {
    if (stage !== "soup") return;
    const interval = setInterval(() => {
      setBubbles((b) => {
        const now = Date.now();
        const next = b.filter((x) => now - x.born < 2200);
        const count = 1 + Math.floor(Math.random() * 3);
        for (let k = 0; k < count; k++) {
          next.push({ id: ++bubbleId.current, x: 18 + Math.random() * 64, born: now });
        }
        return next;
      });
    }, 160);
    return () => clearInterval(interval);
  }, [stage]);

  const handleSoupDrop = (idx: number) => {
    if (success || dropped.includes(idx)) return;
    const nextCorrectIdx = dropped.length;
    if (idx !== nextCorrectIdx) {
      setShake(true);
      setError(`«${sentence.words[idx]}» — не подходит здесь!`);
      setTimeout(() => setShake(false), 500);
      setTimeout(() => setError(null), 1800);
      setDragging(null);
      return;
    }
    const next = [...dropped, idx];
    setDropped(next);
    setError(null);
    if (next.length === sentence.words.length) {
      setSuccess(true);
      triggerConfetti();
      setTimeout(() => setStage("ttt"), 1800);
    }
    setDragging(null);
  };

  const handleTttEnd = () => {
    triggerConfetti();
    setTimeout(() => restartAll(), 2200);
  };

  const resetSoup = () => {
    setDropped([]);
    setSuccess(false);
    setError(null);
    setShake(false);
  };

  const restartAll = () => {
    resetSoup();
    setTttKey((k) => k + 1);
    setStage("soup");
  };

  return (
    <section className="max-w-5xl mx-auto py-4 px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-6"
      >
        <h2 className="font-sans font-extrabold text-white text-[2.25rem] sm:text-[2.7rem]">
          Попробуй сам
        </h2>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true }}
        className="relative mx-auto overflow-hidden rounded-[2rem] shadow-2xl border-4 border-yellow-400/40
                   w-full max-w-[380px] lg:max-w-none
                   h-[612px] lg:h-[522px]"
      >
        {/* Progress dots */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2">
          <StepDot active={stage === "soup"} done={stage === "ttt"} />
          <StepDot active={stage === "ttt"} done={false} />
        </div>

        <AnimatePresence mode="wait">
          {stage === "soup" && (
            <motion.div
              key="soup"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0"
              style={{
                backgroundImage: `linear-gradient(to bottom, rgba(26,10,2,0.78), rgba(26,10,2,0.55) 45%, rgba(26,10,2,0.85)), url(${kitchenBg})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            >
              <SoupGameContent
                gameState="playing"
                sentence={sentence}
                sentences={sentences}
                sentenceIdx={0}
                dropped={dropped}
                positions={positions}
                shake={shake}
                success={success}
                error={error}
                score={success ? 10 : 0}
                bubbles={bubbles}
                courseTitle="Попробуй сам"
                targetLanguage="en"
                dragging={dragging}
                onStart={() => {}}
                onDrop={handleSoupDrop}
                onDrag={setDragging}
                onNext={() => setStage("ttt")}
                onClose={resetSoup}
                onRestart={resetSoup}
              />
            </motion.div>
          )}

          {stage === "ttt" && (
            <motion.div
              key={`ttt-${tttKey}`}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0"
            >
              <TicTacToeInline
                key={tttKey}
                words={TTT_WORDS}
                onEnd={handleTttEnd}
                endDelay={1400}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {showConfetti && <ConfettiBurst key={confettiKey} />}
      </motion.div>
    </section>
  );
}

function StepDot({ active, done }: { active: boolean; done: boolean }) {
  return (
    <div
      className={`h-2 rounded-full transition-all ${
        done ? "w-8 bg-yellow-400" : active ? "w-8 bg-white" : "w-2 bg-white/40"
      }`}
    />
  );
}

export default TryItYourself;
