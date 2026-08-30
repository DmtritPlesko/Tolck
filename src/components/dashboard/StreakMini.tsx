import { motion } from "framer-motion";
import { Flame, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

interface StreakMiniProps {
  streakDays: number;
  todayActive: boolean;
  onClick?: () => void;
  delay?: number;
}

export const StreakMini = ({ streakDays, todayActive, onClick, delay = 0 }: StreakMiniProps) => {
  const currentHour = new Date().getHours();
  const atRisk = !todayActive && streakDays > 0 && currentHour >= 20;
  const warning = !todayActive && streakDays > 0 && currentHour >= 18 && currentHour < 20;
  const pulseFlame = atRisk || warning;

  const streakLabel = streakDays === 1 ? t("dayInRow1") :
    streakDays < 5 ? t("daysInRow2") : t("daysInRow5");

  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "relative w-full text-left bg-card rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-kid border-2 border-transparent hover:border-primary/20 transition-all overflow-hidden",
        atRisk && "border-red-400/60"
      )}
      aria-label={t("streak")}
    >
      {/* subtle flame glow background */}
      <div
        className={cn(
          "pointer-events-none absolute -top-6 -right-6 w-24 h-24 rounded-full blur-2xl opacity-30",
          atRisk ? "bg-red-500" : warning ? "bg-yellow-400" : "bg-orange-400"
        )}
      />

      <div className="relative flex items-start justify-between mb-2 sm:mb-4">
        <motion.div
          className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center shadow-md"
          animate={pulseFlame ? { scale: [1, 1.18, 1], rotate: [0, -8, 8, 0] } : streakDays > 0 ? { scale: [1, 1.08, 1] } : {}}
          transition={{ duration: pulseFlame ? 0.8 : 1.8, repeat: Infinity }}
        >
          <Flame className="w-4 h-4 sm:w-6 sm:h-6 text-white drop-shadow" />
        </motion.div>
        <ChevronRight className="w-4 h-4 text-muted-foreground/60 mt-1" />
      </div>

      <p className="relative text-muted-foreground text-[10px] sm:text-sm font-medium mb-0.5 sm:mb-1 truncate">
        {t("streak")}
      </p>
      <div className="relative flex items-baseline gap-1">
        <p className="text-xl sm:text-3xl font-black text-foreground leading-tight">{streakDays}</p>
        <span className="text-base sm:text-xl">🔥</span>
      </div>
      <p className="relative text-[10px] sm:text-sm text-muted-foreground mt-0.5 sm:mt-1 truncate">
        {streakLabel}
      </p>
    </motion.button>
  );
};
