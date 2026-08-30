import { motion } from "framer-motion";
import { Target, CheckCircle } from "lucide-react";
import { t } from "@/lib/i18n";

interface DailyGoalProps {
  targetXp: number;
  earnedXp: number;
  wordsLearned: number;
  exercisesCompleted: number;
}

export const DailyGoal = ({ targetXp, earnedXp, wordsLearned, exercisesCompleted }: DailyGoalProps) => {
  const progress = Math.min((earnedXp / targetXp) * 100, 100);
  const isComplete = earnedXp >= targetXp;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className={`bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-kid border-4 ${
        isComplete ? "border-primary" : "border-transparent"
      }`}
    >
      <div className="flex items-center gap-3 mb-3 sm:mb-4">
        {isComplete ? (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300 }}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary flex items-center justify-center shrink-0"
          >
            <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </motion.div>
        ) : (
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-secondary/20 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5 sm:w-6 sm:h-6 text-secondary" />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-bold text-foreground text-base sm:text-lg">{t("dailyGoalTitle")}</p>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {isComplete ? t("completed") : `${earnedXp} / ${targetXp} XP`}
          </p>
        </div>
      </div>

      <div className="h-2.5 sm:h-3 bg-muted rounded-full overflow-hidden mb-3 sm:mb-4">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className={`h-full rounded-full ${isComplete ? "bg-primary" : "bg-secondary"}`}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-4">
        <div className="bg-muted/50 rounded-xl sm:rounded-2xl p-2 sm:p-3 text-center">
          <p className="text-xl sm:text-2xl font-bold text-foreground">{wordsLearned}</p>
          <p className="text-[10px] sm:text-xs text-muted-foreground">{t("wordsLearnedCount")}</p>
        </div>
        <div className="bg-muted/50 rounded-xl sm:rounded-2xl p-2 sm:p-3 text-center">
          <p className="text-xl sm:text-2xl font-bold text-foreground">{exercisesCompleted}</p>
          <p className="text-[10px] sm:text-xs text-muted-foreground">{t("exercises")}</p>
        </div>
      </div>
    </motion.div>
  );
};
