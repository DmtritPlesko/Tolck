import { motion } from "framer-motion";
import { Star } from "lucide-react";
import { xpProgressInLevel } from "@/lib/xpSystem";
import { t } from "@/lib/i18n";

interface LevelProgressProps {
  level: number;
  xp: number;
  xpToNextLevel: number;
}

const levelNameKeys = [
  "levelNovice",
  "levelStudent", 
  "levelExpert",
  "levelMaster",
  "levelPro",
  "levelGuru",
  "levelLegend",
] as const;

export const LevelProgress = ({ level, xp, xpToNextLevel }: LevelProgressProps) => {
  const progress = Math.min((xp / xpToNextLevel) * 100, 100);
  const levelNameKey = levelNameKeys[Math.min(level - 1, levelNameKeys.length - 1)];
  const levelName = t(levelNameKey as any);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-kid"
    >
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl gradient-primary flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 sm:w-7 sm:h-7 text-white" />
          </div>
          <div>
            <p className="text-xs sm:text-sm text-muted-foreground font-medium">{t("levelLabel", { n: level })}</p>
            <p className="text-base sm:text-xl font-bold text-foreground">{levelName}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg sm:text-2xl font-black text-primary">{xp} XP</p>
          <p className="text-xs sm:text-sm text-muted-foreground">{t("ofTotal", { n: xpToNextLevel })}</p>
        </div>
      </div>

      <div className="h-3 sm:h-4 bg-muted rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className="h-full gradient-primary rounded-full relative"
        >
          <div className="absolute inset-0 bg-white/20 animate-pulse" />
        </motion.div>
      </div>
      
      <p className="text-center text-xs sm:text-sm text-muted-foreground mt-2">
        {t("xpToNext", { n: Math.max(0, xpToNextLevel - xp) })}
      </p>
    </motion.div>
  );
};
