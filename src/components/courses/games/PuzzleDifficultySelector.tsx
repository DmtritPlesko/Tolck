import { motion } from "framer-motion";
import { Zap, Brain, Crown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type PuzzleDifficulty = 4 | 9 | 12;

interface PuzzleDifficultySelectorProps {
  selected: PuzzleDifficulty;
  onSelect: (d: PuzzleDifficulty) => void;
}

const levels: {
  value: PuzzleDifficulty;
  label: string;
  grid: string;
  icon: typeof Zap;
  title: string;
  subtitle: string;
  time: string;
  gradient: string;
  ring: string;
  iconBg: string;
  rows: number;
  cols: number;
}[] = [
  {
    value: 4,
    label: "2×2",
    grid: "2x2",
    icon: Zap,
    title: "Лёгкий",
    subtitle: "4 фрагмента",
    time: "~2 мин",
    gradient: "from-emerald-400 via-teal-400 to-cyan-400",
    ring: "ring-emerald-400/60 shadow-emerald-500/30",
    iconBg: "bg-emerald-500",
    rows: 2,
    cols: 2,
  },
  {
    value: 9,
    label: "3×3",
    grid: "3x3",
    icon: Brain,
    title: "Средний",
    subtitle: "9 фрагментов",
    time: "~5 мин",
    gradient: "from-amber-400 via-orange-400 to-rose-400",
    ring: "ring-amber-400/60 shadow-orange-500/30",
    iconBg: "bg-orange-500",
    rows: 3,
    cols: 3,
  },
  {
    value: 12,
    label: "4×3",
    grid: "4x3",
    icon: Crown,
    title: "Сложный",
    subtitle: "12 фрагментов",
    time: "~8 мин",
    gradient: "from-fuchsia-500 via-purple-500 to-indigo-500",
    ring: "ring-purple-400/60 shadow-purple-500/30",
    iconBg: "bg-purple-600",
    rows: 3,
    cols: 4,
  },
];

function MiniGrid({ rows, cols }: { rows: number; cols: number }) {
  const cells = rows * cols;
  return (
    <div
      className="grid gap-[3px] w-full aspect-[4/3] p-2 rounded-xl bg-white/25 backdrop-blur-sm border border-white/40"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: cells }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.04, type: "spring", stiffness: 300 }}
          className="rounded-md bg-white/70 shadow-sm"
        />
      ))}
    </div>
  );
}

export function PuzzleDifficultySelector({ selected, onSelect }: PuzzleDifficultySelectorProps) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-2xl">
      {levels.map(({ value, icon: Icon, title, subtitle, time, gradient, ring, iconBg, rows, cols }) => {
        const isActive = selected === value;
        return (
          <motion.button
            key={value}
            whileHover={{ y: -4, scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelect(value)}
            className={cn(
              "relative overflow-hidden rounded-2xl p-3 sm:p-4 text-left transition-all duration-300",
              "bg-gradient-to-br text-white shadow-lg",
              gradient,
              isActive ? cn("ring-4 shadow-xl scale-[1.03]", ring) : "opacity-85 hover:opacity-100",
            )}
          >
            {/* Decorative glow */}
            <div className="absolute -top-6 -right-6 w-20 h-20 bg-white/20 rounded-full blur-2xl pointer-events-none" />

            {/* Active checkmark */}
            {isActive && (
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white flex items-center justify-center shadow-md"
              >
                <Check className="w-4 h-4 text-emerald-600" strokeWidth={3} />
              </motion.div>
            )}

            <div className="relative flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center shadow-md", iconBg)}>
                  <Icon className="w-4 h-4 text-white" />
                </div>
                <span className="font-black text-sm sm:text-base drop-shadow-sm">{title}</span>
              </div>

              <MiniGrid rows={rows} cols={cols} />

              <div className="flex items-baseline justify-between mt-1">
                <span className="text-[11px] sm:text-xs font-bold opacity-95">{subtitle}</span>
                <span className="text-[10px] font-medium opacity-80">{time}</span>
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
