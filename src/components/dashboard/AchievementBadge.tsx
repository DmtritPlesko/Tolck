import { motion } from "framer-motion";
import { t } from "@/lib/i18n";

interface AchievementBadgeProps {
  icon: string;
  name: string;
  description: string;
  earned: boolean;
  earnedAt?: string;
  delay?: number;
}

export const AchievementBadge = ({ 
  icon, 
  name, 
  description, 
  earned, 
  earnedAt,
  delay = 0 
}: AchievementBadgeProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay }}
      whileHover={{ scale: earned ? 1.05 : 1 }}
      className={`relative p-3 sm:p-4 rounded-xl sm:rounded-2xl text-center transition-all ${
        earned 
          ? "bg-card shadow-kid cursor-pointer" 
          : "bg-muted/30 opacity-50"
      }`}
    >
      <div className={`text-2xl sm:text-4xl mb-1 sm:mb-2 ${!earned && "grayscale"}`}>
        {icon}
      </div>
      <p className={`font-bold text-xs sm:text-sm ${earned ? "text-foreground" : "text-muted-foreground"} line-clamp-1`}>
        {name}
      </p>
      <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1 line-clamp-2">{description}</p>
      
      {earned && earnedAt && (
        <p className="text-[10px] sm:text-xs text-primary mt-1 sm:mt-2 font-medium">
          {t("earned")}
        </p>
      )}
      
      {!earned && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-2xl sm:text-3xl opacity-50">🔒</span>
        </div>
      )}
    </motion.div>
  );
};
