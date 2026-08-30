import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, Heart, Play, SlidersHorizontal, Timer, Volume2, VolumeX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FroggyGameSettings } from "./types";
import { FrogArt } from "./FrogArt";

const TURN_OPTIONS = [0, 10, 15, 20, 30, 45];
const LIVES_OPTIONS = [3, 5, 7];

interface Props {
  settings: FroggyGameSettings;
  questionsAvailable: number;
  onChange: (patch: Partial<FroggyGameSettings>) => void;
  onStart: () => void;
  onExit?: () => void;
}

/** Pre-game menu: rules + configurable turn timer, lives and sound. */
export function FroggyMenu({ settings, questionsAvailable, onChange, onStart, onExit }: Props) {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-y-auto p-5 text-center">
      {onExit && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onExit}
          aria-label="Закрыть игру"
          className="absolute right-3 top-3 h-11 w-11 rounded-full bg-emerald-950/20 text-emerald-950 hover:bg-emerald-950/30"
        >
          <X className="h-5 w-5" />
        </Button>
      )}

      {/* mascot frog sitting on a lily pad */}
      <motion.div
        className="relative h-32 w-32 sm:h-40 sm:w-40"
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <svg viewBox="0 0 120 120" className="absolute inset-x-0 bottom-0 h-1/2 w-full" aria-hidden>
          <path
            d="M60 6 C88 6 114 30 114 60 C114 84 96 106 70 113 L60 62 L48 112 C22 106 6 84 7 58 C8 29 32 6 60 6 Z"
            transform="translate(0,-6) scale(1,0.62) translate(0,60)"
            fill="#2f9e44"
            opacity="0.9"
          />
        </svg>
        <div className="absolute inset-x-3 top-0 bottom-6">
          <FrogArt />
        </div>
      </motion.div>

      <div>
        <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-emerald-950 drop-shadow-[0_2px_0_rgba(255,255,255,0.5)]">
          Лягушка ищет берег
        </h2>
        <p className="mt-2 max-w-md text-sm sm:text-base font-semibold text-emerald-950/70">
          Прыгай по кувшинкам с правильными ответами и доберись до берега. Вопросов: {questionsAvailable}.
        </p>
      </div>

      <div className="w-full max-w-md space-y-3">
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="ghost"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            className="min-h-11 rounded-full border-2 border-white/70 bg-white/80 px-4 font-black text-emerald-900 backdrop-blur hover:bg-white"
          >
            <SlidersHorizontal className="mr-2 h-4 w-4" />
            Настройки
            <ChevronDown className={cn("ml-2 h-4 w-4 transition-transform", showSettings && "rotate-180")} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onChange({ enableSound: !settings.enableSound })}
            aria-label={settings.enableSound ? "Выключить звук" : "Включить звук"}
            className="h-11 w-11 rounded-full border-2 border-white/70 bg-white/80 text-emerald-900 backdrop-blur hover:bg-white"
          >
            {settings.enableSound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </Button>
        </div>

        {showSettings && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="overflow-hidden"
          >
            <div className="space-y-4 rounded-3xl border-2 border-white/60 bg-white/80 p-4 backdrop-blur">
              <div>
                <div className="mb-2 flex items-center justify-center gap-2 text-sm font-black uppercase tracking-wide text-emerald-950">
                  <Timer className="h-4 w-4" aria-hidden /> Время на ход
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {TURN_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onChange({ turnSeconds: sec })}
                      className={cn(
                        "min-h-11 rounded-full border-2 px-4 text-sm font-black transition-all",
                        settings.turnSeconds === sec
                          ? "border-emerald-700 bg-emerald-500 text-white shadow-md"
                          : "border-emerald-700/30 bg-white text-emerald-900 hover:bg-emerald-50"
                      )}
                    >
                      {sec === 0 ? "Без таймера" : `${sec} с`}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs font-semibold text-emerald-950/60">
                  Если время хода истекает, лягушка теряет жизнь.
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-center gap-2 text-sm font-black uppercase tracking-wide text-emerald-950">
                  <Heart className="h-4 w-4" aria-hidden /> Жизни
                </div>
                <div className="flex justify-center gap-2">
                  {LIVES_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onChange({ lives: n })}
                      className={cn(
                        "min-h-11 min-w-11 rounded-full border-2 px-4 text-sm font-black transition-all",
                        settings.lives === n
                          ? "border-rose-600 bg-rose-500 text-white shadow-md"
                          : "border-rose-600/30 bg-white text-rose-700 hover:bg-rose-50"
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      <Button
        size="lg"
        variant="ghost"
        onClick={onStart}
        className="min-h-14 rounded-full bg-gradient-to-r from-lime-400 via-emerald-500 to-teal-500 px-10 text-lg font-black text-white shadow-xl hover:brightness-110"
      >
        <Play className="mr-2 h-6 w-6" /> Играть
      </Button>
    </div>
  );
}
