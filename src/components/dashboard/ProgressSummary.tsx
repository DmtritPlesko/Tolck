import { motion } from "framer-motion";
import { TrendingUp, BookOpen, Target, Zap, CheckCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

interface ProgressSummaryProps {
  totalWordsLearned: number;
  totalExercises: number;
  currentStreak: number;
  todayXp: number;
  todayGoal: number;
}

export const ProgressSummary = ({
  totalWordsLearned,
  totalExercises,
  currentStreak,
  todayXp,
  todayGoal,
}: ProgressSummaryProps) => {
  const goalProgress = Math.min((todayXp / todayGoal) * 100, 100);
  const goalReached = todayXp >= todayGoal;

  const stats = [
    { icon: BookOpen, label: t("wordsLearned"), value: totalWordsLearned, color: "text-blue-500", bgColor: "bg-blue-500/10" },
    { icon: CheckCircle, label: t("exercisesLabel"), value: totalExercises, color: "text-green-500", bgColor: "bg-green-500/10" },
    { icon: Target, label: "Streak", value: `${currentStreak} 🔥`, color: "text-orange-500", bgColor: "bg-orange-500/10" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-3xl p-6 shadow-kid"
    >
      <div className="flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-lg">{t("myProgress")}</h3>
      </div>

      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">{t("todayGoal")}</span>
          <span className={cn("text-sm font-medium", goalReached ? "text-green-500" : "text-foreground")}>
            {todayXp} / {todayGoal} XP{goalReached && " ✅"}
          </span>
        </div>
        <Progress value={goalProgress} className={cn("h-3", goalReached && "[&>div]:bg-green-500")} />
        {goalReached && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-green-600 mt-2 text-center font-medium">
            {t("goalReached")}
          </motion.p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className={cn("p-3 rounded-2xl text-center", stat.bgColor)}
          >
            <stat.icon className={cn("w-5 h-5 mx-auto mb-1", stat.color)} />
            <p className="text-xl font-bold">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 p-3 bg-primary/5 rounded-xl text-center">
        {totalWordsLearned === 0 ? (
          <p className="text-sm text-muted-foreground">{t("encourageStart")}</p>
        ) : totalWordsLearned < 10 ? (
          <p className="text-sm text-muted-foreground">{t("encourageFirst10")}</p>
        ) : totalWordsLearned < 50 ? (
          <p className="text-sm text-muted-foreground">{t("encourageTo50")}</p>
        ) : totalWordsLearned < 100 ? (
          <p className="text-sm text-muted-foreground">{t("encourageTo100")}</p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("encourageChampion", { n: totalWordsLearned })}</p>
        )}
      </div>
    </motion.div>
  );
};
