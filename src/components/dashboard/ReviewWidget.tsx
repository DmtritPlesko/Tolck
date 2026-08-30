import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
import { progressService } from "@/services/progressService";
import { t } from "@/lib/i18n";
import { ReviewChoiceDialog } from "@/components/review/ReviewChoiceDialog";

interface ReviewWidgetProps {
  userId: string;
}

export function ReviewWidget({ userId }: ReviewWidgetProps) {
  const [dueCount, setDueCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [choiceOpen, setChoiceOpen] = useState(false);

  useEffect(() => {
    progressService.getDueWords(userId, undefined, 100).then(ids => {
      setDueCount(ids.length);
      setIsLoading(false);
    });
  }, [userId]);

  if (isLoading || dueCount === 0) return null;

  const wordForm = dueCount === 1 ? t("wordSingular") : dueCount < 5 ? t("wordFew") : t("wordMany");

  return (
    <>
      <motion.button
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setChoiceOpen(true)}
        className="w-full bg-gradient-to-r from-accent to-accent/80 p-3 sm:p-4 rounded-2xl text-accent-foreground text-left transition-all hover:shadow-lg flex items-center gap-3 sm:gap-4"
      >
        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0">
          <RefreshCw className="w-5 h-5 sm:w-6 sm:h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm sm:text-base">{t("reviewWords")}</p>
          <p className="text-xs sm:text-sm opacity-80 truncate">{t("wordsWaiting", { n: dueCount, word: wordForm })}</p>
        </div>
        <div className="bg-white/20 rounded-full px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm font-bold shrink-0">{dueCount}</div>
      </motion.button>
      <ReviewChoiceDialog open={choiceOpen} onOpenChange={setChoiceOpen} />
    </>
  );
}
