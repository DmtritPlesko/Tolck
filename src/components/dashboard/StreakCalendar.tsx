import { motion, AnimatePresence } from "framer-motion";
import { Flame, Trophy, TrendingUp, Calendar, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

interface ActivityDay {
  date: string;
  exercisesCompleted: number;
  wordsLearned: number;
  earnedXp: number;
  isActive: boolean;
}

interface StreakCalendarProps {
  streakDays: number;
  longestStreak?: number;
  lastWeekActivity: ActivityDay[];
  celebrate?: boolean;
}

const getLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getDayNames = (): string[] => {
  // Short day names - keep compact, these are universal abbreviations
  return ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
};

export const StreakCalendar = ({ 
  streakDays, 
  longestStreak = 0,
  lastWeekActivity,
  celebrate = false,
}: StreakCalendarProps) => {
  const now = new Date();
  const currentHour = now.getHours();
  now.setHours(0, 0, 0, 0);
  const today = getLocalDateString(now);
  const activeDaysThisWeek = lastWeekActivity.filter(d => d.isActive).length;
  const dayNames = getDayNames();
  const todayActivity = lastWeekActivity.find(d => d.date === today);
  const todayActive = !!todayActivity?.isActive;

  const streakLabel = streakDays === 1 ? t("dayInRow1") : 
    streakDays < 5 ? t("daysInRow2") : t("daysInRow5");

  // Urgency state
  const hoursLeft = Math.max(0, 24 - currentHour);
  const atRisk = !todayActive && streakDays > 0 && currentHour >= 20;
  const warning = !todayActive && streakDays > 0 && currentHour >= 18 && currentHour < 20;

  let urgencyMessage = "";
  let urgencyTone: "success" | "warning" | "danger" | "info" = "info";
  if (todayActive) {
    urgencyMessage = `Какой ты молодец! Теперь ${streakDays} ${streakDays === 1 ? "день" : streakDays < 5 ? "дня" : "дней"} занятий ✅`;
    urgencyTone = "success";
  } else if (atRisk) {
    urgencyMessage = `Осталось ${hoursLeft} ${hoursLeft === 1 ? "час" : hoursLeft < 5 ? "часа" : "часов"}! Не прерывай серию 🔥`;
    urgencyTone = "danger";
  } else if (warning || (!todayActive && streakDays > 0)) {
    urgencyMessage = "Занимайся сегодня, чтобы не потерять streak 🔥";
    urgencyTone = "warning";
  }

  const pulseFlame = atRisk || warning;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-kid"
    >
      <div className="flex items-center justify-between mb-3 sm:mb-4">
        <div className="flex items-center gap-2 sm:gap-3">
          <motion.div 
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center shrink-0"
            animate={pulseFlame ? { scale: [1, 1.2, 1], rotate: [0, -8, 8, 0] } : streakDays > 0 ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: pulseFlame ? 0.8 : 1.5, repeat: Infinity }}
          >
            <Flame className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </motion.div>
          <div>
            <p className="text-2xl sm:text-3xl font-black text-foreground">{streakDays}</p>
            <p className="text-xs sm:text-sm text-muted-foreground">{streakLabel}</p>
          </div>
        </div>

        {longestStreak > 0 && longestStreak > streakDays && (
          <div className="text-right">
            <div className="flex items-center gap-1 text-muted-foreground">
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-500" />
              <span className="text-xs sm:text-sm">{t("record")}</span>
            </div>
            <p className="font-bold text-sm sm:text-base text-foreground">{t("nDays", { n: longestStreak })}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-3 sm:mb-4">
        {lastWeekActivity.map((day, index) => {
          const isToday = day.date === today;
          const isPast = day.date < today;
          
          // When celebrating: animate today's cell igniting with a delay
          const igniteToday = celebrate && isToday && day.isActive;
          return (
            <div key={day.date} className="text-center relative">
              <p className={cn(
                "text-[10px] sm:text-xs mb-0.5 sm:mb-1",
                isToday ? "font-bold text-primary" : "text-muted-foreground"
              )}>
                {dayNames[index]}
              </p>
              <motion.div
                initial={igniteToday ? { scale: 0.6 } : { scale: 0 }}
                animate={igniteToday
                  ? { scale: [0.6, 1.4, 1], rotate: [0, -15, 15, 0] }
                  : { scale: 1 }}
                transition={igniteToday
                  ? { delay: 0.9, duration: 0.9, ease: "easeOut" }
                  : { delay: 0.3 + index * 0.05 }}
                className={cn(
                  "w-8 h-8 sm:w-9 sm:h-9 mx-auto rounded-full flex items-center justify-center text-xs sm:text-sm font-medium transition-all relative",
                  day.isActive 
                    ? "bg-gradient-to-br from-orange-400 to-red-500 text-white shadow-lg" 
                    : isPast
                      ? "bg-muted/50 text-muted-foreground"
                      : isToday
                        ? "bg-primary/20 text-primary border-2 border-dashed border-primary"
                        : "bg-muted text-muted-foreground"
                )}
                title={day.isActive 
                  ? `${day.exercisesCompleted} ${t("exercises")}, ${day.wordsLearned} ${t("wordsLearnedCount")}, ${day.earnedXp} XP` 
                  : isPast ? t("missed") : t("ahead")
                }
              >
                {day.isActive ? "🔥" : isToday ? "?" : "·"}
                {igniteToday && (
                  <motion.span
                    className="pointer-events-none absolute inset-0 rounded-full"
                    initial={{ boxShadow: "0 0 0px 0px rgba(251,146,60,0.0)" }}
                    animate={{ boxShadow: ["0 0 0px 0px rgba(251,146,60,0)", "0 0 24px 12px rgba(251,146,60,0.7)", "0 0 0px 0px rgba(251,146,60,0)"] }}
                    transition={{ delay: 0.9, duration: 1.4 }}
                  />
                )}
              </motion.div>
              {igniteToday && (
                <AnimatePresence>
                  {[...Array(8)].map((_, i) => {
                    const angle = (i / 8) * Math.PI * 2;
                    const dx = Math.cos(angle) * 28;
                    const dy = Math.sin(angle) * 28;
                    return (
                      <motion.span
                        key={i}
                        className="absolute left-1/2 top-1/2 text-yellow-400"
                        initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
                        animate={{ x: dx, y: dy, opacity: [0, 1, 0], scale: [0, 1, 0.6] }}
                        transition={{ delay: 1.0, duration: 1.0 }}
                      >
                        <Sparkles className="w-3 h-3" />
                      </motion.span>
                    );
                  })}
                </AnimatePresence>
              )}
              {day.isActive && day.earnedXp > 0 && (
                <p className="text-[9px] sm:text-xs text-muted-foreground mt-0.5 sm:mt-1">
                  +{day.earnedXp}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-2 sm:pt-3 border-t border-border/50">
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-muted-foreground">
          <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>{t("thisWeek", { n: activeDaysThisWeek })}</span>
        </div>
        
        {streakDays > 0 ? (
          <div className="flex items-center gap-1 text-xs sm:text-sm text-green-600">
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{t("keepItUp")}</span>
          </div>
        ) : (
          <p className="text-xs sm:text-sm text-muted-foreground">
            {t("startToday")}
          </p>
        )}
      </div>

      {urgencyMessage && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={cn(
            "mt-2 sm:mt-3 p-2 rounded-lg text-[11px] sm:text-xs font-semibold text-center",
            urgencyTone === "success" && "bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-300",
            urgencyTone === "warning" && "bg-yellow-50 dark:bg-yellow-950/30 text-yellow-700 dark:text-yellow-300",
            urgencyTone === "danger" && "bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 animate-pulse",
          )}
        >
          {urgencyMessage}
        </motion.div>
      )}
      {streakDays >= 3 && !urgencyMessage && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-2 sm:mt-3 p-2 bg-yellow-50 dark:bg-yellow-950/30 rounded-lg text-[10px] sm:text-xs text-yellow-700 dark:text-yellow-300 text-center"
        >
          {t("streakProtection")}
        </motion.div>
      )}
    </motion.div>
  );
};
