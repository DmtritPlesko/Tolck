import { Timer, Trophy, ArrowLeft, Volume2, VolumeX, Heart, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  current: number;
  total: number;
  score: number;
  seconds: number;
  showTimer: boolean;
  soundOn: boolean;
  lives: number;
  maxLives: number;
  /** seconds left in the current turn (null = turn timer disabled) */
  turnLeft?: number | null;
  turnTotal?: number;
  onToggleSound: () => void;
  onBack?: () => void;
  onMenu?: () => void;
}

export function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function GameHeader({
  current,
  total,
  score,
  seconds,
  showTimer,
  soundOn,
  lives,
  maxLives,
  turnLeft,
  turnTotal = 0,
  onToggleSound,
  onBack,
  onMenu,
}: Props) {
  const turnActive = typeof turnLeft === "number" && turnTotal > 0;
  const turnRatio = turnActive ? Math.max(0, Math.min(1, turnLeft! / turnTotal)) : 0;
  const urgent = turnActive && turnLeft! <= 5;

  return (
    <div className="space-y-2 rounded-3xl bg-gradient-to-r from-lime-400 via-emerald-500 to-teal-500 p-2 shadow-lg">
      <div className="flex items-center gap-2 flex-wrap">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full min-h-11 min-w-11 bg-white/25 text-white hover:bg-white/40 hover:text-white"
            onClick={onBack}
            aria-label="Назад"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
        )}
        <span
          className="rounded-full bg-white/25 px-3 py-1.5 text-sm font-black tabular-nums text-white"
          aria-live="polite"
        >
          {Math.min(current + 1, total)} / {total}
        </span>

        <span
          className="flex items-center gap-0.5 rounded-full bg-white/25 px-2 py-1.5"
          aria-label={`Жизней: ${lives}`}
        >
          {Array.from({ length: maxLives }).map((_, i) => (
            <Heart
              key={i}
              className={cn(
                "w-4 h-4 transition-all",
                i < lives ? "fill-rose-500 text-rose-100" : "text-white/40"
              )}
              aria-hidden
            />
          ))}
        </span>

        <div className="ml-auto flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full bg-amber-300 px-3 py-1.5 text-sm font-black text-amber-950 shadow-inner">
            <Trophy className="w-4 h-4" aria-hidden />
            <span className="tabular-nums">{score}</span>
            <span className="sr-only">очков</span>
          </span>
          {turnActive && (
            <span
              className={cn(
                "flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-black tabular-nums shadow-inner transition-colors",
                urgent ? "bg-rose-500 text-white animate-pulse" : "bg-white text-emerald-900"
              )}
              aria-label={`Осталось на ход: ${turnLeft} секунд`}
            >
              <Timer className="w-4 h-4" aria-hidden />
              {turnLeft}с
            </span>
          )}
          {showTimer && (
            <span className="hidden sm:flex items-center gap-1 rounded-full bg-white/25 px-3 py-1.5 text-sm font-black tabular-nums text-white">
              {formatTime(seconds)}
            </span>
          )}
          {onMenu && (
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full min-h-11 min-w-11 bg-white/25 text-white hover:bg-white/40 hover:text-white"
              onClick={onMenu}
              aria-label="Меню игры"
            >
              <Settings2 className="w-5 h-5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full min-h-11 min-w-11 bg-white/25 text-white hover:bg-white/40 hover:text-white"
            onClick={onToggleSound}
            aria-label={soundOn ? "Выключить звук" : "Включить звук"}
          >
            {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </Button>
        </div>
      </div>

      {/* turn timer bar */}
      <div className="h-2 overflow-hidden rounded-full bg-white/30">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-1000 ease-linear",
            turnActive ? (urgent ? "bg-rose-500" : "bg-white") : "bg-white/70"
          )}
          style={{ width: `${turnActive ? turnRatio * 100 : total > 0 ? (current / total) * 100 : 0}%` }}
        />
      </div>
    </div>
  );
}
