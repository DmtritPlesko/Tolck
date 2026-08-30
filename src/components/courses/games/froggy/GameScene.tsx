import { motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FroggyAnswer } from "./types";
import { FROG_START, type ScenePoint } from "./layout";
import { FrogArt } from "./FrogArt";

const LETTERS = ["A", "B", "C", "D"];

interface Props {
  answers: FroggyAnswer[];
  positions: ScenePoint[];
  frog: ScenePoint;
  /** answer id currently selected (frog is jumping to / standing on it) */
  selectedId: string | null;
  wrongIds: string[];
  revealCorrect: boolean;
  locked: boolean;
  jumpKey: number;
  /** increments on every forward step — scrolls the pond downwards */
  sceneKey: number;
  /** fill the parent height instead of using a fixed aspect ratio */
  fill?: boolean;
  /** show the shore band at the top (last question / finish) */
  showShore?: boolean;
  /** frog has reached the shore — hide pads */
  onShore?: boolean;
  onSelect: (answerId: string) => void;
}

/** Detailed SVG lily pad — real leaf silhouette with a wedge notch, not a circle. */
function PadArt({ tone, flower }: { tone: "idle" | "correct" | "wrong" | "hint"; flower: boolean }) {
  const palette =
    tone === "wrong"
      ? { a: "#ffc9c9", b: "#e03131", c: "#8c1010" }
      : tone === "correct" || tone === "hint"
        ? { a: "#d3f9d8", b: "#37b24d", c: "#155724" }
        : { a: "#a9e34b", b: "#2f9e44", c: "#14532d" };

  // organic leaf outline (slightly irregular) with a V notch cut at the bottom-right
  const leaf =
    "M60 6 C88 6 114 30 114 60 C114 84 96 106 70 113 L60 62 L48 112 C22 106 6 84 7 58 C8 29 32 6 60 6 Z";

  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full drop-shadow-xl" aria-hidden>
      <defs>
        <radialGradient id={`pad-${tone}`} cx="36%" cy="30%" r="76%">
          <stop offset="0%" stopColor={palette.a} />
          <stop offset="55%" stopColor={palette.b} />
          <stop offset="100%" stopColor={palette.c} />
        </radialGradient>
      </defs>
      {/* water reflection */}
      <ellipse cx="60" cy="110" rx="42" ry="7" fill="#0c4a6e" opacity="0.22" />
      {/* leaf body */}
      <path d={leaf} fill={`url(#pad-${tone})`} />
      <path d={leaf} fill="none" stroke={palette.c} strokeWidth="3" opacity="0.55" />
      {/* radial veins from the notch center */}
      <g stroke={palette.c} strokeWidth="1.6" opacity="0.4" strokeLinecap="round" fill="none">
        {[-72, -50, -28, -8, 12, 34, 56, 78, 100, 122, 144, 166, 188, 210, 232, 254].map((deg) => (
          <path
            key={deg}
            d="M60 62 q6 -22 2 -44"
            transform={`rotate(${deg} 60 62)`}
          />
        ))}
      </g>
      {/* wet highlight */}
      <ellipse cx="42" cy="30" rx="20" ry="9" fill="#ffffff" opacity="0.2" transform="rotate(-18 42 30)" />
      {flower && (
        <g transform="translate(98 30) scale(0.5)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse key={deg} cx="0" cy="-14" rx="5.5" ry="14" fill="#ffdeeb" transform={`rotate(${deg})`} />
          ))}
          {[22, 112, 202, 292].map((deg) => (
            <ellipse key={`i-${deg}`} cx="0" cy="-8" rx="4" ry="8" fill="#fff0f6" transform={`rotate(${deg})`} />
          ))}
          <circle cx="0" cy="0" r="5.5" fill="#ffd43b" />
        </g>
      )}
    </svg>
  );
}


function LilyPad({
  answer,
  letter,
  position,
  state,
  disabled,
  flower,
  onSelect,
}: {
  answer: FroggyAnswer;
  letter: string;
  position: ScenePoint;
  state: "idle" | "correct" | "wrong" | "hint";
  disabled: boolean;
  flower: boolean;
  onSelect: () => void;
}) {
  return (
    <motion.button
      type="button"
      layout={false}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6 }}
      transition={{ type: "spring", stiffness: 220, damping: 18 }}
      whileHover={disabled ? undefined : { scale: 1.07 }}
      whileTap={disabled ? undefined : { scale: 0.95 }}
      disabled={disabled}
      onClick={onSelect}
      aria-label={`Вариант ${letter}: ${answer.text}`}
      className={cn(
        "absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none",
        "w-[5.5rem] h-[5.5rem] sm:w-[7rem] sm:h-[7rem]",
        "focus-visible:ring-4 focus-visible:ring-secondary",
        disabled ? "cursor-default" : "cursor-pointer"
      )}
      style={{ left: `${position.x}%`, top: `${position.y}%` }}
    >
      <motion.span
        className="relative block w-full h-full"
        animate={{ y: [0, -3, 0, 3, 0] }}
        transition={{ duration: 4 + position.x / 40, repeat: Infinity, ease: "easeInOut" }}
      >
        <PadArt tone={state} flower={flower} />
        <span className="absolute inset-0 flex flex-col items-center justify-center px-3">
          <span className="text-[10px] font-black uppercase text-emerald-950/60">{letter}</span>
          <span className="text-sm sm:text-lg font-black leading-tight text-emerald-950 text-center break-words max-w-[5.5rem] drop-shadow-[0_1px_0_rgba(255,255,255,0.5)]">
            {answer.text}
          </span>
          {state === "correct" && <Check className="w-4 h-4 text-emerald-950" aria-hidden />}
          {state === "wrong" && <X className="w-4 h-4 text-white" aria-hidden />}
        </span>
      </motion.span>
    </motion.button>
  );
}

export function GameScene({
  answers,
  positions,
  frog,
  selectedId,
  wrongIds,
  revealCorrect,
  locked,
  jumpKey,
  sceneKey,
  fill,
  showShore,
  onShore,
  onSelect,
}: Props) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-3xl border-4 border-white/70 shadow-2xl",
        fill ? "h-full" : "aspect-[4/3] sm:aspect-[16/10]"
      )}
    >
      {/* water */}
      <div className="absolute inset-0 bg-gradient-to-b from-sky-200 via-cyan-400 to-sky-500" />
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 75" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="100" height="75" fill="url(#shine)" />
        {[10, 24, 38, 52, 66].map((y, i) => (
          <path
            key={y}
            d={`M0 ${y} q12 -3 24 0 t24 0 t24 0 t24 0`}
            fill="none"
            stroke="#ffffff"
            strokeOpacity={0.18 + i * 0.02}
            strokeWidth="0.7"
          />
        ))}
      </svg>

      {/* shore at the top (goal) */}
      {showShore && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="absolute left-0 right-0 top-0 h-[24%]"
        >
          <div className="absolute inset-0 bg-gradient-to-b from-lime-600 via-lime-500 to-yellow-300" />
          <svg className="absolute -bottom-1 left-0 w-full h-6" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
            <path d="M0 0 q10 8 20 3 t20 3 t20 -3 t20 3 t20 -2 V0 Z" fill="#fde68a" />
          </svg>
          <div className="absolute inset-x-0 top-2 text-center text-xs sm:text-sm font-black uppercase tracking-wider text-lime-950/80">
            Берег
          </div>
        </motion.div>
      )}

      {/* pond layer scrolls downwards after each forward jump */}
      <motion.div
        key={sceneKey}
        className="absolute inset-0"
        initial={{ y: "-18%" }}
        animate={{ y: "0%" }}
        transition={{ duration: 0.55, ease: "easeOut" }}
      >
        {/* decorative pads */}
        <div className="pointer-events-none absolute left-[6%] top-[54%] h-10 w-14 rounded-full bg-emerald-700/40" />
        <div className="pointer-events-none absolute right-[5%] top-[16%] h-9 w-12 rounded-full bg-emerald-700/30" />

        {/* answer lily pads */}
        {!onShore &&
          answers.map((a, i) => {
            const state: "idle" | "correct" | "wrong" | "hint" = wrongIds.includes(a.id)
              ? "wrong"
              : selectedId === a.id && a.isCorrect
                ? "correct"
                : revealCorrect && a.isCorrect
                  ? "hint"
                  : "idle";
            return (
              <LilyPad
                key={a.id}
                answer={a}
                letter={LETTERS[i] || String(i + 1)}
                position={positions[i] || { x: 50, y: 30 }}
                state={state}
                flower={i % 2 === 0}
                disabled={locked || wrongIds.includes(a.id)}
                onSelect={() => onSelect(a.id)}
              />
            );
          })}
      </motion.div>

      {/* home pad — stays where the frog started, never follows the jump */}
      {!onShore && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 sm:w-28 sm:h-28"
          style={{ left: `${FROG_START.x}%`, top: `${FROG_START.y}%` }}
        >
          <PadArt tone="idle" flower={false} />
        </div>
      )}


      {/* frog — lands exactly in the middle of the chosen lily pad */}
      <motion.div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-40 w-40 sm:h-[12.5rem] sm:w-[12.5rem] z-10"
        animate={{ left: `${frog.x}%`, top: `${frog.y}%` }}
        transition={{ duration: 0.62, ease: "easeInOut" }}
        style={{ left: `${frog.x}%`, top: `${frog.y}%` }}
      >
        <motion.div
          key={jumpKey}
          className="w-full h-full"
          animate={{
            y: [0, -52, -34, 0, 4, 0],
            scaleY: [1, 1.14, 1, 0.82, 1.05, 1],
            scaleX: [1, 0.88, 1, 1.18, 0.97, 1],
          }}
          transition={{ duration: 0.68, ease: "easeOut", times: [0, 0.25, 0.5, 0.75, 0.9, 1] }}
        >
          <FrogArt />
        </motion.div>
      </motion.div>
    </div>
  );
}
