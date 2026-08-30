import { ReactNode, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Play, Flame, Target, Trophy, Star, BookOpen, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";
import flashcardUser from "@/assets/flashcard-user.png.asset.json";
import { ActivityDay } from "@/services/streakService";
import { StudentAssignments } from "@/components/dashboard/StudentAssignments";
import { NotificationsButton } from "@/components/dashboard/NotificationsButton";
import { ProfileMenuButton } from "@/components/dashboard/ProfileMenuButton";
import { ReviewChoiceDialog } from "@/components/review/ReviewChoiceDialog";
import { t } from "@/lib/i18n";

interface RecentLessonInfo {
  lessonId: string;
  moduleId: string;
  moduleTitle: string;
  coverImage: string | null;
  languageName: string | null;
}

interface MobileDashboardProps {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  onAvatarChange: (url: string) => void;
  level: number;
  xpInLevel: number;
  xpNeededForLevel: number;
  totalXp: number;
  streakDays: number;
  lastWeekActivity: ActivityDay[];
  dailyGoal: { targetXp: number; earnedXp: number; wordsLearned: number; exercisesCompleted: number };
  wordsToReview: number;
  recentLesson: RecentLessonInfo | null;
  factSlot?: ReactNode;
  bottomSlot?: ReactNode;
  userRole?: string;
}

const WEEKDAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

const levelNames: Record<string, string> = {
  levelNovice: "Новичок",
  levelStudent: "Студент",
  levelExpert: "Эксперт",
  levelMaster: "Мастер",
  levelPro: "Про",
  levelGuru: "Гуру",
  levelLegend: "Легенда",
};

const levelNameKeys = [
  "levelNovice", "levelStudent", "levelExpert", "levelMaster", "levelPro", "levelGuru", "levelLegend",
] as const;

export const MobileDashboard = ({
  userId,
  displayName,
  avatarUrl,
  onAvatarChange,
  level,
  xpInLevel,
  xpNeededForLevel,
  totalXp,
  streakDays,
  lastWeekActivity,
  dailyGoal,
  wordsToReview,
  recentLesson,
  factSlot,
  bottomSlot,
  userRole = "student",
}: MobileDashboardProps) => {
  const navigate = useNavigate();
  const [reviewChoiceOpen, setReviewChoiceOpen] = useState(false);
  const [teacherName, setTeacherName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: rels } = await supabase
        .from("user_relationships")
        .select("parent_user_id")
        .eq("child_user_id", userId)
        .limit(1)
        .maybeSingle();
      if (!rels?.parent_user_id || cancelled) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", rels.parent_user_id)
        .maybeSingle();
      if (!cancelled && prof?.display_name) setTeacherName(prof.display_name);
    })();
    return () => { cancelled = true; };
  }, [userId]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const d = String(today.getDate()).padStart(2, "0");
  const todayKey = `${y}-${m}-${d}`;

  const goalProgress = Math.min(100, Math.round((dailyGoal.earnedXp / Math.max(1, dailyGoal.targetXp)) * 100));
  const levelProgress = Math.min(100, Math.round((xpInLevel / Math.max(1, xpNeededForLevel)) * 100));
  const levelNameKey = levelNameKeys[Math.min(level - 1, levelNameKeys.length - 1)];
  const levelName = levelNames[levelNameKey] || "Новичок";

  const roleLabel = userRole === "teacher" ? "Преподаватель" : userRole === "parent" ? "Родитель" : "Ученик";

  return (
    <div className="min-h-screen bg-primary relative overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between relative">
        <div className="flex items-center gap-1 min-w-0">
          <img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-[51px] w-[51px] object-contain shrink-0" />
          <span className="text-2xl font-normal text-white font-some-time-later tracking-[0.05em]">
            ТОЛКЪ
          </span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationsButton userId={userId} />
          <ProfileMenuButton
            userId={userId}
            avatarUrl={avatarUrl}
            roleLabel={roleLabel}
            teacherName={teacherName}
            onAvatarChange={onAvatarChange}
          />
        </div>
      </div>

      {/* Greeting */}
      <div className="px-4 pt-2 pb-5 relative z-10">
        <h1 className="text-2xl font-black text-white leading-tight">
          Привет, {displayName} <span className="inline-block">👋</span>
        </h1>
      </div>

      {/* Assignments from teacher (visible on the colored header area) */}
      {userRole !== "teacher" && (
        <div className="px-4 pb-4 relative z-10">
          <StudentAssignments userId={userId} />
        </div>
      )}

      {/* White panel */}
      <div className="relative z-10 -mt-4 bg-background rounded-t-[32px] px-4 pt-4 pb-28 space-y-4 flex-1">
        {/* 1. Daily Review — compact yellow card */}
        <motion.button
          onClick={() => setReviewChoiceOpen(true)}
          whileTap={{ scale: 0.98 }}
          className="w-full text-left relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-amber-300 to-yellow-400 text-amber-950 shadow-md"
        >
          <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full bg-white/30 pointer-events-none" />
          <img
            src={flashcardUser.url}
            alt=""
            className="absolute -right-2 top-1/2 -translate-y-1/2 w-48 h-48 object-contain pointer-events-none z-0 drop-shadow-md"
            width={768}
            height={768}
            loading="lazy"
          />

          <div className="relative z-10 flex flex-col items-start gap-3 pr-28">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-900/80 mb-0.5 whitespace-nowrap">
                <Sparkles className="w-3 h-3" />
                Ежедневное повторение
              </div>
              <div className="text-base font-black leading-tight">Повторить слова</div>
              <div className="text-[11px] font-semibold text-amber-900/70 mt-0.5">
                {wordsToReview} {wordsToReview === 1 ? "слово" : wordsToReview < 5 ? "слова" : "слов"} ждут
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-white text-amber-600 text-xs font-extrabold px-3 py-2 rounded-xl shadow-sm">
              Начать <Play className="w-3 h-3 fill-current" />
            </div>
          </div>
        </motion.button>


        {/* 2. Streak */}
        {(() => {
          const milestones = [3, 7, 14, 30, 60, 100, 180, 365];
          const nextMilestone = milestones.find((m) => m > streakDays) ?? streakDays + 30;
          const prevMilestone = [...milestones].reverse().find((m) => m <= streakDays) ?? 0;
          const streakProgress = Math.min(
            100,
            Math.max(
              0,
              ((streakDays - prevMilestone) / Math.max(1, nextMilestone - prevMilestone)) * 100,
            ),
          );
          return (
            <div className="relative overflow-hidden bg-card rounded-3xl p-4 shadow-sm border border-border/50">
              {/* soft warm glow */}
              <div className="pointer-events-none absolute -top-16 -right-10 w-44 h-44 rounded-full bg-gradient-to-br from-orange-300/30 via-rose-300/20 to-transparent blur-2xl" />

              <div className="relative flex items-center gap-3 mb-3">
                {/* Voluminous 3D flame */}
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 16 }}
                  className="relative w-14 h-14 shrink-0"
                >
                  {/* outer glow */}
                  <motion.div
                    animate={{ opacity: [0.55, 0.85, 0.55], scale: [1, 1.08, 1] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute inset-0 rounded-full bg-orange-400/50 blur-xl"
                  />
                  {/* base orb with rich gradient */}
                  <div
                    className="absolute inset-0 rounded-2xl shadow-[0_8px_20px_-6px_rgba(244,63,94,0.55),inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-6px_12px_rgba(120,20,0,0.35)]"
                    style={{
                      background:
                        "radial-gradient(circle at 30% 25%, #fff7a8 0%, #ffd24d 22%, #ff8a2b 48%, #f43f5e 80%, #b91c1c 100%)",
                    }}
                  />
                  {/* highlight */}
                  <div className="absolute top-1.5 left-2 w-3 h-2 rounded-full bg-white/70 blur-[2px]" />
                  {/* flame icon with flicker */}
                  <motion.div
                    animate={{ y: [0, -1.5, 0, -1, 0], rotate: [-2, 2, -1, 1, -2] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    <Flame
                      className="w-7 h-7 text-white drop-shadow-[0_2px_3px_rgba(180,30,0,0.6)]"
                      fill="white"
                      strokeWidth={1.5}
                    />
                  </motion.div>
                </motion.div>

                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5">
                    <motion.span
                      key={streakDays}
                      initial={{ scale: 0.6, opacity: 0, y: -6 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ type: "spring", stiffness: 280, damping: 18 }}
                      className="text-3xl font-black text-foreground leading-none bg-gradient-to-br from-orange-500 to-rose-600 bg-clip-text text-transparent"
                    >
                      {streakDays}
                    </motion.span>
                    <span className="text-[11px] font-bold text-muted-foreground">
                      {streakDays === 1 ? "день" : streakDays < 5 ? "дня" : "дней"} подряд
                    </span>
                  </div>
                  <div className="text-[10px] font-semibold text-muted-foreground/80 mt-1">
                    До {nextMilestone} дней: <span className="text-foreground font-bold">{Math.max(0, nextMilestone - streakDays)}</span>
                  </div>
                </div>

                {streakDays > 0 && (
                  <div className="ml-auto text-[10px] font-extrabold text-orange-700 bg-gradient-to-r from-amber-100 to-orange-100 px-2.5 py-1 rounded-full border border-orange-200/70 shrink-0">
                    🚀 Так держать!
                  </div>
                )}
              </div>

              {/* Animated milestone progress bar */}
              <div className="relative h-2.5 bg-muted rounded-full overflow-hidden mb-3">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${streakProgress}%` }}
                  transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-[0_0_10px_rgba(249,115,22,0.55)]"
                >
                  <motion.div
                    animate={{ x: ["-100%", "200%"] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
                    className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                  />
                </motion.div>
              </div>

              <div className="relative flex gap-1.5">
                {(() => {
                  const lastActiveIdx = lastWeekActivity.map((d) => !!d?.isActive).lastIndexOf(true);
                  return WEEKDAY_LABELS.map((lbl, idx) => {
                    const day = lastWeekActivity[idx];
                    const isToday = day?.date === todayKey;
                    const isActive = !!day?.isActive;
                    const isLastActive = isActive && idx === lastActiveIdx;
                    return (
                      <div key={lbl} className="flex-1 flex flex-col items-center gap-1">
                        <div className="text-[9px] font-bold text-muted-foreground">
                          {lbl}
                        </div>
                        <motion.div
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ delay: 0.05 * idx, type: "spring", stiffness: 300, damping: 18 }}
                          className={`relative w-9 h-9 rounded-full flex items-center justify-center ${
                            isActive
                              ? isToday
                                ? "shadow-[0_4px_14px_-2px_rgba(244,63,94,0.6)] ring-2 ring-orange-200"
                                : "shadow-[0_3px_10px_-2px_rgba(249,115,22,0.5)]"
                              : "bg-muted border-2 border-dashed border-border"
                          }`}
                          style={
                            isActive
                              ? {
                                  background:
                                    "radial-gradient(circle at 30% 25%, #fff7a8 0%, #ffd24d 22%, #ff8a2b 52%, #f43f5e 85%, #b91c1c 100%)",
                                }
                              : undefined
                          }
                        >
                          {isLastActive && (
                            <>
                              <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.55),inset_0_-4px_8px_rgba(120,20,0,0.35)]" />
                              <motion.div
                                animate={{ y: [0, -1, 0, -0.5, 0], rotate: [-3, 3, -1, 2, -3] }}
                                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut", delay: idx * 0.1 }}
                                className="relative"
                              >
                                <Flame
                                  className="w-7 h-7 text-white drop-shadow-[0_1px_2px_rgba(180,30,0,0.7)]"
                                  fill="white"
                                  strokeWidth={1.5}
                                />
                              </motion.div>
                            </>
                          )}
                        </motion.div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          );
        })()}

        {/* 3. Bento grid: Continue (left tall) | Goal (right top), Level (right bottom) */}
        <div className="grid grid-cols-2 gap-3">
          {/* Continue learning — left, spans 2 rows, blue block with framed module cover */}
          <motion.button
            onClick={() => {
              if (recentLesson) navigate(`/course/${recentLesson.moduleId}?lesson=${recentLesson.lessonId}`);
              else navigate("/courses");
            }}
            whileTap={{ scale: 0.98 }}
            animate={{
              scale: [1, 1.012, 1],
              boxShadow: [
                "0 10px 15px -3px rgba(59, 130, 246, 0.25), 0 4px 6px -4px rgba(59, 130, 246, 0.15)",
                "0 18px 28px -6px rgba(59, 130, 246, 0.45), 0 10px 12px -5px rgba(59, 130, 246, 0.25)",
                "0 10px 15px -3px rgba(59, 130, 246, 0.25), 0 4px 6px -4px rgba(59, 130, 246, 0.15)",
              ],
            }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            className="row-span-2 relative overflow-hidden rounded-3xl text-left flex flex-col min-h-[220px] bg-gradient-to-br from-primary to-info text-primary-foreground"
          >
            <div className="absolute -right-8 -top-8 w-24 h-24 rounded-full bg-primary-foreground/10 pointer-events-none" />
            <div className="relative p-4 flex flex-col h-full">
              {recentLesson?.coverImage ? (
                <div className="w-full aspect-square rounded-2xl overflow-hidden shadow-md">
                  <img
                    src={recentLesson.coverImage}
                    alt={recentLesson.moduleTitle}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full aspect-square rounded-2xl bg-primary-foreground/15 flex items-center justify-center">
                  <BookOpen className="w-12 h-12 text-primary-foreground" />
                </div>
              )}
              <div className="mt-auto">
                <div className="text-base font-black leading-tight line-clamp-2">
                  {recentLesson?.moduleTitle ?? "Начни обучение"}
                </div>
                {recentLesson?.languageName && (
                  <div className="text-[11px] text-primary-foreground/80 mt-0.5 truncate font-semibold">
                    {recentLesson.languageName}
                  </div>
                )}
              </div>
              <div className="pt-3">
                <div className="inline-flex items-center gap-1.5 bg-primary-foreground text-primary text-xs font-extrabold px-3 py-1.5 rounded-xl shadow-md">
                  Продолжить <Play className="w-3 h-3 fill-current" />
                </div>
              </div>
            </div>
          </motion.button>

          {/* Goal — right top */}
          <div className="relative overflow-hidden rounded-3xl p-4 bg-amber-50 shadow-sm border border-amber-100">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center mb-2 shadow-sm">
              <Target className="w-4 h-4 text-white" />
            </div>
            <div className="text-2xl font-black text-foreground leading-none">
              {dailyGoal.earnedXp}<span className="text-sm text-muted-foreground font-semibold">/{dailyGoal.targetXp}</span>
            </div>
            <div className="text-[10px] font-semibold text-muted-foreground mt-1">
              {t("todayGoal")}
            </div>
            <div className="h-1.5 bg-amber-100 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-400 to-amber-500 rounded-full"
                style={{ width: `${goalProgress}%` }}
              />
            </div>
          </div>

          {/* Level — right bottom */}
          <motion.button
            onClick={() => navigate("/profile")}
            whileTap={{ scale: 0.98 }}
            className="relative overflow-hidden rounded-3xl p-4 bg-card border border-border shadow-sm text-left"
          >
            <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-success/10 pointer-events-none" />
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green to-success flex items-center justify-center mb-2 shadow-sm">
              <Star className="w-4 h-4 text-white" />
            </div>
            <div className="text-2xl font-black text-foreground leading-none">
              {level}
            </div>
            <div className="text-[10px] font-semibold text-muted-foreground mt-1">
              {levelName} · {xpInLevel}/{xpNeededForLevel}
            </div>
            <div className="h-1.5 bg-muted rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-green to-success rounded-full"
                style={{ width: `${levelProgress}%` }}
              />
            </div>
          </motion.button>
        </div>


        {factSlot}

        {bottomSlot}
      </div>
      <ReviewChoiceDialog open={reviewChoiceOpen} onOpenChange={setReviewChoiceOpen} />
    </div>
  );
};
