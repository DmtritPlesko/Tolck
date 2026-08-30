import { motion } from "framer-motion";
import { BookOpen, Trophy, Heart, ChevronDown, ChevronUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { t } from "@/lib/i18n";

interface QuickActionsProps {
  showFavorites: boolean;
  onToggleFavorites: () => void;
  onShowAchievements?: () => void;
}

export const QuickActions = ({ showFavorites, onToggleFavorites, onShowAchievements }: QuickActionsProps) => {
  const navigate = useNavigate();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-kid space-y-3 sm:space-y-4"
    >
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        animate={{ 
          boxShadow: [
            "0 0 0 0 rgba(139, 92, 246, 0)",
            "0 0 0 12px rgba(139, 92, 246, 0.3)",
            "0 0 0 0 rgba(139, 92, 246, 0)"
          ]
        }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        onClick={() => navigate("/courses")}
        className="w-full gradient-primary p-4 sm:p-6 rounded-2xl text-white text-left transition-all hover:shadow-xl group"
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 sm:w-14 sm:h-14 bg-white/20 rounded-xl sm:rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform shrink-0">
            <BookOpen className="w-6 h-6 sm:w-8 sm:h-8" />
          </div>
          <div>
            <p className="font-bold text-lg sm:text-xl">{t("myCourses")}</p>
            <p className="text-white/80 text-xs sm:text-sm">{t("continueLearning")}</p>
          </div>
        </div>
      </motion.button>

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => (onShowAchievements ? onShowAchievements() : navigate("/achievements"))}
          className="gradient-fun p-3 sm:p-4 rounded-xl sm:rounded-2xl text-white text-left transition-all hover:shadow-lg"
        >
          <Trophy className="w-5 h-5 sm:w-6 sm:h-6 mb-1.5 sm:mb-2" />
          <p className="font-bold text-xs sm:text-sm">{t("achievements")}</p>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          onClick={onToggleFavorites}
          className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl text-white text-left transition-all hover:shadow-lg ${
            showFavorites 
              ? "bg-gradient-to-br from-pink-500 to-rose-600" 
              : "bg-gradient-to-br from-rose-400 to-pink-500"
          }`}
        >
          <div className="flex items-center justify-between">
            <Heart className={`w-5 h-5 sm:w-6 sm:h-6 ${showFavorites ? "fill-white" : ""}`} />
            {showFavorites ? <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </div>
          <p className="font-bold text-xs sm:text-sm mt-1.5 sm:mt-2">{t("favorites")}</p>
        </motion.button>
      </div>
    </motion.div>
  );
};
