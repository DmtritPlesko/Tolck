import { motion } from "framer-motion";
import { Trophy, Star, Target, RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Homka } from "@/components/mascot/Homka";

interface QuizResultProps {
  score: number;
  total: number;
  xpEarned: number;
  onRestart: () => void;
  onGoHome: () => void;
}

export const QuizResult = ({
  score,
  total,
  xpEarned,
  onRestart,
  onGoHome,
}: QuizResultProps) => {
  const percentage = Math.round((score / total) * 100);
  
  let emotion: "happy" | "cheering" | "encouraging" = "happy";
  let message = "";
  let stars = 0;

  if (percentage >= 90) {
    emotion = "cheering";
    message = "Невероятно! Ты настоящий мастер! 🎉";
    stars = 3;
  } else if (percentage >= 70) {
    emotion = "happy";
    message = "Отлично! Так держать! 👏";
    stars = 2;
  } else if (percentage >= 50) {
    emotion = "encouraging";
    message = "Хорошо! Попробуй ещё раз! 💪";
    stars = 1;
  } else {
    emotion = "encouraging";
    message = "Не сдавайся! Практика делает мастера! 🌟";
    stars = 0;
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-md mx-auto text-center"
    >
      {/* Mascot */}
      <motion.div
        initial={{ y: -50 }}
        animate={{ y: 0 }}
        transition={{ type: "spring", bounce: 0.5 }}
      >
        <Homka emotion={emotion} size="lg" className="mx-auto mb-4" />
      </motion.div>

      {/* Result Card */}
      <motion.div
        initial={{ y: 20 }}
        animate={{ y: 0 }}
        className="card-kid p-8"
      >
        {/* Stars */}
        <div className="flex justify-center gap-2 mb-4">
          {[1, 2, 3].map((starNum) => (
            <motion.div
              key={starNum}
              initial={{ scale: 0, rotate: -180 }}
              animate={{ 
                scale: starNum <= stars ? 1 : 0.5, 
                rotate: 0,
                opacity: starNum <= stars ? 1 : 0.3
              }}
              transition={{ delay: starNum * 0.2, type: "spring" }}
            >
              <Star
                className={`w-12 h-12 ${
                  starNum <= stars 
                    ? "text-yellow-500 fill-yellow-500" 
                    : "text-muted-foreground"
                }`}
              />
            </motion.div>
          ))}
        </div>

        <h2 className="text-2xl font-bold mb-2">{message}</h2>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 my-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-primary/10 rounded-2xl p-4"
          >
            <Target className="w-8 h-8 mx-auto mb-2 text-primary" />
            <p className="text-3xl font-bold text-primary">{score}/{total}</p>
            <p className="text-sm text-muted-foreground">Правильных</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-yellow-500/10 rounded-2xl p-4"
          >
            <Trophy className="w-8 h-8 mx-auto mb-2 text-yellow-500" />
            <p className="text-3xl font-bold text-yellow-600">+{xpEarned}</p>
            <p className="text-sm text-muted-foreground">XP заработано</p>
          </motion.div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={onGoHome}
            className="flex-1 gap-2"
          >
            <Home className="w-4 h-4" />
            На главную
          </Button>
          <Button
            onClick={onRestart}
            className="btn-primary flex-1 gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Ещё раз
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
};
