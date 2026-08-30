import { motion } from "framer-motion";
import { Target, CheckCircle, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

interface DailyGoalMiniProps {
  targetXp: number;
  earnedXp: number;
  onClick?: () => void;
  delay?: number;
}

export const DailyGoalMini = ({ targetXp, earnedXp, onClick, delay = 0 }: DailyGoalMiniProps) => {
  const progress = Math.min((earnedXp / Math.max(1, targetXp)) * 100, 100);
  const isComplete = earnedXp >= targetXp;

  const Wrapper: any = onClick ? motion.button : motion.div;

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileHover={{ scale: 1.02 }}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      className={cn(
        "relative w-full text-left bg-card rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-kid border-2 transition-all overflow-hidden",
        isComplete ? "border-primary/60" : "border-transparent hover:border-primary/20"
      )}
      aria-label={t("dailyGoalTitle")}
    >
      <div
        className={cn(
          "pointer-events-none absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-30",
          isComplete ? "bg-primary" : "bg-secondary"
        )}
      />

      <div className="relative flex items-start justify-between mb-2 sm:mb-4">
        <motion.div
          className={cn(
            "w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-md",
            isComplete ? "bg-primary" : "bg-secondary"
          )}
          animate={isComplete ? { scale: [1, 1.08, 1] } : {}}
          transition={{ duration: 1.8, repeat: Infinity }}
        >
          {isComplete ? (
            <CheckCircle className="w-4 h-4 sm:w-6 sm:h-6 text-white drop-shadow" />
          ) : (
            <Target className="w-4 h-4 sm:w-6 sm:h-6 text-white drop-shadow" />
          )}
        </motion.div>
        {onClick && <ChevronRight className="w-4 h-4 text-muted-foreground/60 mt-1" />}
      </div>

      <p className="relative text-muted-foreground text-[10px] sm:text-sm font-medium mb-0.5 sm:mb-1 truncate">
        {t("dailyGoalTitle")}
      </p>
      <p className="relative text-xl sm:text-3xl font-black text-foreground leading-tight">
        {earnedXp}
        <span className="text-sm sm:text-lg text-muted-foreground font-bold">/{targetXp}</span>
      </p>

      <div className="relative h-1.5 sm:h-2 bg-muted rounded-full overflow-hidden mt-2">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className={cn("h-full rounded-full", isComplete ? "bg-primary" : "bg-secondary")}
        />
      </div>
    </Wrapper>
  );
};
