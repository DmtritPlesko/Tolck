import { motion } from "framer-motion";
import { RotateCcw, ArrowRight, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTime } from "./GameHeader";

interface Props {
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number;
  score: number;
  duration: number;
  attemptNumber?: number;
  onRetry: () => void;
  onContinue?: () => void;
  onExit?: () => void;
}

export function GameResult({
  totalQuestions,
  correctAnswers,
  accuracy,
  score,
  duration,
  attemptNumber,
  onRetry,
  onContinue,
  onExit,
}: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="text-center space-y-5 py-4"
    >
      <div className="text-6xl" aria-hidden>
        {accuracy === 100 ? "🏆" : accuracy >= 60 ? "🎉" : "🐸"}
      </div>
      <div>
        <h2 className="text-2xl font-extrabold">
          {accuracy === 100 ? "Идеально!" : accuracy >= 60 ? "Отлично!" : "Хорошая попытка!"}
        </h2>
        <p className="text-muted-foreground">Ты прошёл игру</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Правильно" value={`${correctAnswers} / ${totalQuestions}`} />
        <Stat label="Точность" value={`${accuracy}%`} />
        <Stat label="Время" value={formatTime(duration)} />
        <Stat label="Очки" value={`+${score}`} />
      </div>

      {attemptNumber ? (
        <p className="text-xs text-muted-foreground">Попытка №{attemptNumber} сохранена</p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button onClick={onRetry} className="rounded-full min-h-11">
          <RotateCcw className="w-4 h-4 mr-2" /> Повторить
        </Button>
        {onContinue && (
          <Button variant="secondary" onClick={onContinue} className="rounded-full min-h-11">
            Продолжить урок <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        )}
        {onExit && (
          <Button variant="outline" onClick={onExit} className="rounded-full min-h-11">
            <Home className="w-4 h-4 mr-2" /> К курсу
          </Button>
        )}
      </div>
    </motion.div>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-muted p-3">
    <div className="text-lg font-black tabular-nums">{value}</div>
    <div className="text-xs text-muted-foreground">{label}</div>
  </div>
);
