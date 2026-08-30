import { motion } from "framer-motion";
import { Star, Zap } from "lucide-react";

interface QuizProgressProps {
  current: number;
  total: number;
  score: number;
  streak: number;
}

export const QuizProgress = ({ current, total, score, streak }: QuizProgressProps) => {
  const progress = (current / total) * 100;

  return (
    <div className="w-full max-w-lg mx-auto mb-8">
      {/* Stats Row */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-4">
          {/* Score */}
          <motion.div
            className="flex items-center gap-1 bg-yellow-500/20 px-3 py-1 rounded-full"
            whileHover={{ scale: 1.05 }}
          >
            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
            <span className="font-bold text-yellow-600">{score}</span>
          </motion.div>

          {/* Streak */}
          {streak > 0 && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="flex items-center gap-1 bg-orange-500/20 px-3 py-1 rounded-full"
            >
              <Zap className="w-4 h-4 text-orange-500 fill-orange-500" />
              <span className="font-bold text-orange-600">×{streak}</span>
            </motion.div>
          )}
        </div>

        <span className="text-sm font-medium text-muted-foreground">
          {current} / {total}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-4 bg-muted rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-primary to-secondary rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ type: "spring", stiffness: 100 }}
        />
      </div>
    </div>
  );
};
