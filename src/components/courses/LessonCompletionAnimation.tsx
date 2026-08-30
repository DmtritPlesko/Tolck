import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, Trophy, RotateCcw, CheckCircle2, Sparkles, UserPlus, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import mascotKids from "@/assets/characters/mascot-kids.webp";

interface ConfettiPiece {
  id: number;
  x: number;
  delay: number;
  duration: number;
  color: string;
  size: number;
  rotation: number;
}

interface LessonCompletionAnimationProps {
  lessonTitle: string;
  score?: number;
  totalQuestions?: number;
  xpEarned?: number;
  isGuest?: boolean;
  onRestart: () => void;
  onClose: () => void;
  onRegister?: () => void;
}

const CONFETTI_COLORS = [
  "#FF6B6B", // Red
  "#4ECDC4", // Teal
  "#FFE66D", // Yellow
  "#95E1D3", // Mint
  "#F38181", // Coral
  "#AA96DA", // Lavender
  "#FCBAD3", // Pink
  "#A8D8EA", // Sky blue
];

export function LessonCompletionAnimation({
  lessonTitle,
  score = 0,
  totalQuestions = 0,
  xpEarned = 0,
  isGuest = false,
  onRestart,
  onClose,
  onRegister,
}: LessonCompletionAnimationProps) {
  const [showConfetti, setShowConfetti] = useState(true);

  // Generate confetti pieces
  const confettiPieces = useMemo<ConfettiPiece[]>(() => {
    return Array.from({ length: 50 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 0.5,
      duration: 2 + Math.random() * 2,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      size: 8 + Math.random() * 12,
      rotation: Math.random() * 360,
    }));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setShowConfetti(false), 4000);
    return () => clearTimeout(timer);
  }, []);

  const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 100;
  
  // Calculate stars based on percentage
  const stars = percentage >= 90 ? 3 : percentage >= 66 ? 2 : percentage >= 33 ? 1 : 0;

  // Get message based on performance
  const getMessage = () => {
    if (percentage >= 90) return { text: "Невероятно! Ты настоящий мастер! 🎉", emotion: "cheering" };
    if (percentage >= 70) return { text: "Отлично! Так держать! 👏", emotion: "happy" };
    if (percentage >= 50) return { text: "Хорошо! Попробуй ещё раз! 💪", emotion: "encouraging" };
    return { text: "Не сдавайся! Практика делает мастера! 🌟", emotion: "encouraging" };
  };

  const message = getMessage();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary/20 via-background to-accent/20 backdrop-blur-sm"
    >
      {/* Confetti */}
      <AnimatePresence>
        {showConfetti && (
          <div className="fixed inset-0 pointer-events-none overflow-hidden">
            {confettiPieces.map((piece) => (
              <motion.div
                key={piece.id}
                initial={{
                  x: `${piece.x}vw`,
                  y: -20,
                  rotate: 0,
                  opacity: 1,
                }}
                animate={{
                  y: "110vh",
                  rotate: piece.rotation + 720,
                  opacity: [1, 1, 0],
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: piece.duration,
                  delay: piece.delay,
                  ease: "easeOut",
                }}
                className="absolute"
                style={{
                  width: piece.size,
                  height: piece.size,
                  backgroundColor: piece.color,
                  borderRadius: Math.random() > 0.5 ? "50%" : "2px",
                }}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0, y: 50 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ delay: 0.2, type: "spring", bounce: 0.4 }}
        className="relative max-w-md w-full mx-4"
      >
        {/* Sparkle decorations */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute -top-8 -right-8 text-yellow-400"
        >
          <Sparkles className="w-16 h-16 opacity-50" />
        </motion.div>
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-4 -left-4 text-primary"
        >
          <Sparkles className="w-12 h-12 opacity-40" />
        </motion.div>

        <div className="bg-card rounded-3xl shadow-2xl border-2 border-primary/20 overflow-hidden">
          {/* Mascot */}
          <div className="relative pt-6 pb-2 px-6 bg-gradient-to-b from-primary/10 to-transparent">
            <motion.div
              initial={{ y: -100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4, type: "spring", bounce: 0.5 }}
              className="flex justify-center"
            >
              <motion.img
                src={mascotKids}
                alt="Поздравляем!"
                className="h-28 object-contain drop-shadow-lg"
                animate={{
                  y: [0, -8, 0],
                  rotate: [0, 2, -2, 0],
                }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            </motion.div>
          </div>

          {/* Stars */}
          <div className="flex justify-center gap-2 py-4">
            {[1, 2, 3].map((starNum) => (
              <motion.div
                key={starNum}
                initial={{ scale: 0, rotate: -180 }}
                animate={{
                  scale: starNum <= stars ? 1 : 0.6,
                  rotate: 0,
                  opacity: starNum <= stars ? 1 : 0.3,
                }}
                transition={{
                  delay: 0.6 + starNum * 0.15,
                  type: "spring",
                  bounce: 0.6,
                }}
              >
                <Star
                  className={cn(
                    "w-12 h-12 drop-shadow-lg",
                    starNum <= stars
                      ? "text-yellow-400 fill-yellow-400"
                      : "text-muted-foreground/40"
                  )}
                />
              </motion.div>
            ))}
          </div>

          {/* Message */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className="text-center px-6 pb-4"
          >
            <h2 className="text-2xl font-bold text-foreground mb-1">
              Урок пройден! 🎉
            </h2>
            <p className="text-muted-foreground text-sm">{lessonTitle}</p>
            <p className="text-lg font-medium mt-2 text-primary">{message.text}</p>
          </motion.div>

          {/* Stats */}
          {totalQuestions > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 }}
              className="grid grid-cols-2 gap-3 px-6 pb-4"
            >
              <div className="bg-green-500/10 rounded-2xl p-4 text-center border border-green-500/20">
                <Trophy className="w-7 h-7 text-green-500 mx-auto mb-1" />
                <p className="text-2xl font-bold text-green-600">+{xpEarned}</p>
                <p className="text-xs text-muted-foreground">XP заработано</p>
              </div>
              <div className="bg-primary/10 rounded-2xl p-4 text-center border border-primary/20">
                <CheckCircle2 className="w-7 h-7 text-primary mx-auto mb-1" />
                <p className="text-2xl font-bold text-primary">{percentage}%</p>
                <p className="text-xs text-muted-foreground">
                  {score} из {totalQuestions}
                </p>
              </div>
            </motion.div>
          )}

          {/* Guest mode message */}
          {isGuest && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.1 }}
              className="text-center text-sm text-muted-foreground px-6 pb-4"
            >
              Зарегистрируйтесь, чтобы сохранять прогресс и получать достижения
            </motion.p>
          )}

          {/* Actions */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2 }}
            className="p-6 pt-2 flex flex-col sm:flex-row gap-3"
          >
            {isGuest ? (
              <>
                <Button
                  variant="default"
                  onClick={onRegister}
                  className="flex-1 gap-2 bg-primary hover:bg-primary/90"
                >
                  <UserPlus className="w-4 h-4" />
                  Создать аккаунт
                </Button>
                <Button
                  variant="outline"
                  onClick={onRestart}
                  className="flex-1 gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Ещё раз
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={onRestart}
                  className="flex-1 gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Повторить
                </Button>
                <Button
                  onClick={onClose}
                  className="flex-1 gap-2 bg-primary text-white hover:bg-primary/90"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Готово
                </Button>
              </>
            )}
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}
