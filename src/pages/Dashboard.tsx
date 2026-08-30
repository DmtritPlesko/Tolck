import { useEffect, useState, useCallback, lazy, Suspense } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { LogOut, Settings, Zap, BookOpen, Target, Home, GraduationCap, Loader2, Trophy, Play, Flame, Star, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { LevelProgress } from "@/components/dashboard/LevelProgress";
import { DailyGoal } from "@/components/dashboard/DailyGoal";
import { DailyGoalMini } from "@/components/dashboard/DailyGoalMini";
import { AchievementBadge } from "@/components/dashboard/AchievementBadge";
import { StreakCalendar } from "@/components/dashboard/StreakCalendar";
import { StreakMini } from "@/components/dashboard/StreakMini";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ProgressSummary } from "@/components/dashboard/ProgressSummary";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { ViewSwitcher } from "@/components/dashboard/ViewSwitcher";
import { StudentAssignments } from "@/components/dashboard/StudentAssignments";
import { NotificationsButton } from "@/components/dashboard/NotificationsButton";
import { MobileDashboard } from "@/components/dashboard/MobileDashboard";
import { MyFeedPosts } from "@/components/dashboard/MyFeedPosts";
import { useIsMobile } from "@/hooks/use-mobile";
import { CulturalFactCard, getFactEmoji, isFactUnlockedToday } from "@/components/dashboard/CulturalFactCard";
import { MyTeachers } from "@/components/courses/MyTeachers";
import { ReviewWidget } from "@/components/dashboard/ReviewWidget";
import { ReviewChoiceDialog } from "@/components/review/ReviewChoiceDialog";
import { progressService } from "@/services/progressService";
import { resolveLanguageLabel } from "@/lib/languageNames";
const FavoriteFacts = lazy(() => import("@/components/dashboard/FavoriteFacts").then(m => ({ default: m.FavoriteFacts })));
const DailyFactModal = lazy(() => import("@/components/dashboard/DailyFactModal").then(m => ({ default: m.DailyFactModal })));
const OnboardingWizard = lazy(() => import("@/components/onboarding/OnboardingWizard").then(m => ({ default: m.OnboardingWizard })));
import { streakService, StreakData } from "@/services/streakService";
import mascotKids from "@/assets/characters/mascot-kids.webp";
import { AvatarUploader } from "@/components/AvatarUploader";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";
import flashcardUser from "@/assets/flashcard-user.png.asset.json";
import { xpProgressInLevel, calculateLevel } from "@/lib/xpSystem";
import { t } from "@/lib/i18n";
import { SEO } from "@/components/SEO";
interface Profile {
  display_name: string;
  xp: number;
  level: number;
  streak_days: number;
  avatar_url: string | null;
  onboarding_completed: boolean;
}
interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  earned_at?: string;
}

const Dashboard = () => {
  const {
    user,
    signOut,
    loading
  } = useAuth();
  const navigate = useNavigate();

  // Common state
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userRoles, setUserRoles] = useState<string[]>([]);
  const [reviewChoiceOpen, setReviewChoiceOpen] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showDailyFact, setShowDailyFact] = useState(false);
  const [dailyFact, setDailyFact] = useState<{ fact: string; emoji: string; languageName: string } | null>(null);
  const [showStreakDetails, setShowStreakDetails] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [celebrateStreak, setCelebrateStreak] = useState(false);

  // Student-specific state
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [dailyGoal, setDailyGoal] = useState({
    targetXp: 50,
    earnedXp: 0,
    wordsLearned: 0,
    exercisesCompleted: 0
  });
  const [recentLesson, setRecentLesson] = useState<{
    lessonId: string;
    courseId: string | null;
    moduleId: string;
    moduleTitle: string;
    coverImage: string | null;
    languageName: string | null;
  } | null>(null);
  const [wordsToReview, setWordsToReview] = useState(0);

  // Show the locked-chest modal once per day while the daily goal isn't reached
  useEffect(() => {
    if (!user || isDataLoading) return;
    if (dailyGoal.earnedXp >= dailyGoal.targetXp || isFactUnlockedToday()) return;
    const DAILY_CHEST_KEY = "daily_chest_shown";
    const today = new Date().toISOString().split("T")[0];
    if (localStorage.getItem(DAILY_CHEST_KEY) === today) return;
    localStorage.setItem(DAILY_CHEST_KEY, today);
    setShowDailyFact(true);
  }, [user, isDataLoading, dailyGoal.earnedXp, dailyGoal.targetXp]);



  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data: progress } = await supabase
        .from("lesson_progress")
        .select("lesson_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (cancelled || !progress?.lesson_id) return;

      const { data: lesson } = await supabase
        .from("lessons")
        .select("id, module_id")
        .eq("id", progress.lesson_id)
        .maybeSingle();
      if (cancelled || !lesson?.module_id) return;

      const { data: mod } = await supabase
        .from("modules")
        .select("id, title, cover_image_url, course_id")
        .eq("id", lesson.module_id)
        .maybeSingle();
      if (cancelled || !mod) return;

      let languageName: string | null = null;
      let languageCode: string | null = null;
      if (mod.course_id) {
        const { data: course } = await supabase
          .from("courses")
          .select("language_profile_id")
          .eq("id", mod.course_id)
          .maybeSingle();
        if (course?.language_profile_id) {
          const { data: profile } = await supabase
            .from("language_profiles")
            .select("language_code, language_name")
            .eq("id", course.language_profile_id)
            .maybeSingle();
          languageCode = profile?.language_code ?? null;
          languageName = resolveLanguageLabel(languageCode, profile?.language_name ?? null, "ru");
        }
      }

      if (cancelled) return;
      setRecentLesson({
        lessonId: lesson.id,
        courseId: mod.course_id ?? null,
        moduleId: mod.id,
        moduleTitle: mod.title,
        coverImage: mod.cover_image_url ?? null,
        languageName,
      });
    })();
    return () => { cancelled = true; };
  }, [user]);


  useEffect(() => {
    if (!user) return;
    progressService.getDueWords(user.id, undefined, 100).then(ids => setWordsToReview(ids.length));
  }, [user]);
  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);
  useEffect(() => {
    if (user) {
      fetchAllData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchAllData = async () => {
    if (!user) return;
    setIsDataLoading(true);
    const today = new Date().toISOString().split("T")[0];
    try {
      // Fire all independent queries in parallel
      const [
        rolesRes,
        profileRes,
        goalRes,
        achievementsData,
        streakDataResult,
      ] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", user.id),
        supabase
          .from("profiles")
          .select("display_name, xp, level, streak_days, avatar_url, onboarding_completed, daily_xp_goal")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("daily_goals")
          .select("target_xp, earned_xp, words_learned, exercises_completed")
          .eq("user_id", user.id)
          .eq("date", today)
          .maybeSingle(),
        fetchAchievements(),
        streakService.getStreakData(user.id),
      ]);

      const roles = (rolesRes.data || []).map((r: any) => r.role);
      setUserRoles(roles.length > 0 ? roles : ["student"]);

      // Тестовый аккаунт: онбординг запускается кнопкой из профиля (?onboarding=1)
      const onboardingRequested =
        new URLSearchParams(window.location.search).get("onboarding") === "1";

      if (profileRes.data) {
        setProfile({
          ...(profileRes.data as Profile),
          streak_days: streakDataResult.currentStreak,
        });
        if (!profileRes.data.onboarding_completed || onboardingRequested) {
          setShowOnboarding(true);
        }
      }



      setAchievements(achievementsData);
      setStreakData(streakDataResult);

      // Detect streak extension today and celebrate once per day
      const todayStr = today;
      const todayActive = !!streakDataResult.lastWeekActivity?.find(d => d.date === todayStr && d.isActive);
      const celebratedKey = `streak_celebrated_${todayStr}`;
      if (todayActive && streakDataResult.currentStreak > 0 && !localStorage.getItem(celebratedKey)) {
        localStorage.setItem(celebratedKey, "1");
        setTimeout(() => setCelebrateStreak(true), 600);
      }

      const preferredTargetXp =
        (profileRes.data as { daily_xp_goal?: number } | null)?.daily_xp_goal ?? 50;

      if (goalRes.data) {
        setDailyGoal({
          targetXp: goalRes.data.target_xp ?? preferredTargetXp,
          earnedXp: goalRes.data.earned_xp,
          wordsLearned: goalRes.data.words_learned,
          exercisesCompleted: goalRes.data.exercises_completed,
        });
      } else {
        // No daily_goals row for today yet — show the user's preferred goal
        // so the dashboard doesn't display an unrelated default number.
        setDailyGoal({
          targetXp: preferredTargetXp,
          earnedXp: 0,
          wordsLearned: 0,
          exercisesCompleted: 0,
        });
      }
    } finally {
      setIsDataLoading(false);
    }
  };
  const fetchAchievements = async (): Promise<Achievement[]> => {
    if (!user) return [];
    const {
      data: allAchievements
    } = await supabase.from("achievements").select("*").order("condition_value", {
      ascending: true
    });
    const {
      data: userAchievements
    } = await supabase.from("user_achievements").select("achievement_id, earned_at").eq("user_id", user.id);
    const earnedIds = new Set(userAchievements?.map(ua => ua.achievement_id) || []);
    const earnedMap = new Map(userAchievements?.map(ua => [ua.achievement_id, ua.earned_at]) || []);
    return (allAchievements || []).map(a => ({
      id: a.id,
      name: a.name,
      description: a.description,
      icon: a.icon,
      earned: earnedIds.has(a.id),
      earned_at: earnedMap.get(a.id)
    }));
  };
  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };
  const totalXp = profile?.xp || 0;
  const currentLevel = calculateLevel(totalXp);
  const { current: xpInLevel, needed: xpNeededForLevel } = xpProgressInLevel(totalXp);
  const isTeacher = userRoles.includes("teacher") || userRoles.includes("parent");
  const isMobile = useIsMobile();
  if (loading || userRoles.length === 0) {
    return <div className="min-h-screen bg-primary flex items-center justify-center">
        <motion.div animate={{
        rotate: 360
      }} transition={{
        duration: 1,
        repeat: Infinity,
        ease: "linear"
      }} className="w-12 h-12 border-4 border-white border-t-transparent rounded-full" />
      </div>;
  }

  // Mobile redesigned dashboard (students only — teachers keep desktop layout for now)
  if (isMobile && user) {
    return (
      <>
        <SEO title="Личный кабинет — ТОЛКЪ" description="Ваш прогресс, курсы и достижения на платформе ТОЛКЪ." path="/dashboard" noindex />
        <MobileDashboard
          userId={user.id}
          displayName={profile?.display_name || t("user")}
          avatarUrl={profile?.avatar_url ?? null}
          onAvatarChange={(url) => setProfile((p) => (p ? { ...p, avatar_url: url } : p))}
          level={currentLevel}
          xpInLevel={xpInLevel}
          xpNeededForLevel={xpNeededForLevel}
          totalXp={totalXp}
          streakDays={streakData?.currentStreak || 0}
          lastWeekActivity={streakData?.lastWeekActivity || []}
          dailyGoal={dailyGoal}
          wordsToReview={wordsToReview}
          recentLesson={recentLesson}
          userRole={userRoles[0]}
          factSlot={
            <CulturalFactCard
              userId={user.id}
              goalCompleted={dailyGoal.earnedXp >= dailyGoal.targetXp}
              onFactLoaded={(fact) => {
                setDailyFact({ fact: fact.fact, emoji: fact.emoji || getFactEmoji(fact.type), languageName: fact.languageName });
              }}
            />
          }
          bottomSlot={<MyFeedPosts userId={user.id} />}
        />

        {/* Modals reused */}
        <Suspense fallback={null}>
          <DailyFactModal
            open={showDailyFact}
            targetXp={dailyGoal.targetXp}
            earnedXp={dailyGoal.earnedXp}
            onDismiss={() => setShowDailyFact(false)}
          />
        </Suspense>

        {showOnboarding && profile && (
          <Suspense fallback={null}>
            <OnboardingWizard
              userId={user.id}
              displayName={profile.display_name || t("user")}
              role={(userRoles.includes("teacher") ? "teacher" : userRoles.includes("parent") ? "parent" : "student") as "student" | "parent" | "teacher"}
              onComplete={() => {
                setShowOnboarding(false);
                setProfile(prev => prev ? { ...prev, onboarding_completed: true } : prev);
              }}
            />
          </Suspense>
        )}

        <Dialog open={showStreakDetails} onOpenChange={setShowStreakDetails}>
          <DialogContent className="max-w-md p-0 bg-transparent border-0 shadow-none">
            <StreakCalendar streakDays={streakData?.currentStreak || 0} longestStreak={streakData?.longestStreak} lastWeekActivity={streakData?.lastWeekActivity || []} />
          </DialogContent>
        </Dialog>
        <Dialog open={celebrateStreak} onOpenChange={setCelebrateStreak}>
          <DialogContent className="max-w-md p-0 bg-transparent border-0 shadow-none">
            <StreakCalendar streakDays={streakData?.currentStreak || 0} longestStreak={streakData?.longestStreak} lastWeekActivity={streakData?.lastWeekActivity || []} celebrate />
          </DialogContent>
        </Dialog>
        <Dialog open={showAchievements} onOpenChange={setShowAchievements}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-500" />
                <h3 className="font-bold text-foreground text-lg">{t("achievements")}</h3>
                <span className="ml-auto text-sm text-muted-foreground">{achievements.filter(a => a.earned).length}/{achievements.length}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                {achievements.map((achievement, index) => (
                  <AchievementBadge key={achievement.id} {...achievement} delay={index * 0.03} />
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return <div className="min-h-screen bg-primary overflow-hidden relative flex flex-col">
      <SEO title="Личный кабинет — ТОЛКЪ" description="Ваш прогресс, курсы и достижения на платформе ТОЛКЪ." path="/dashboard" noindex />
      {/* Header */}
      <header className="relative z-10 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-1 min-w-0">
            <img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-[51px] w-[51px] sm:h-[63px] sm:w-[63px] object-contain shrink-0" />
            <span className="text-2xl sm:text-3xl font-normal text-white font-some-time-later tracking-[0.05em]">ТОЛКЪ</span>
            {isTeacher && <span className="hidden xs:flex ml-1 px-2 py-0.5 sm:px-3 sm:py-1 bg-white/20 rounded-full text-xs sm:text-sm text-white items-center gap-1">
                <GraduationCap className="w-3 h-3 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">{userRoles.includes("teacher") ? t("teacher") : t("parent")}</span>
              </span>}
            {!isTeacher && user && <MyTeachers userId={user.id} compact />}
          </div>

          <div className="flex items-center gap-1 sm:gap-4 flex-shrink-0">
            {user && <NotificationsButton userId={user.id} />}
          </div>

        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 px-3 sm:px-6 pt-4 sm:pt-8 pb-0 flex-1 flex flex-col">
        <div className="max-w-6xl">
          {/* Welcome section */}
          <motion.div initial={{
          opacity: 0,
          y: 20
        }} animate={{
          opacity: 1,
          y: 0
        }} className="flex flex-row items-center gap-3 sm:gap-5 mb-6 sm:mb-8">
            {user && (
              <AvatarUploader
                userId={user.id}
                avatarUrl={profile?.avatar_url ?? null}
                onChange={(url) => setProfile((p) => (p ? { ...p, avatar_url: url } : p))}
                className="h-16 w-16 sm:h-24 sm:w-24"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-4xl font-black text-white mb-1 sm:mb-2 leading-tight flex flex-wrap items-center gap-2 sm:gap-3">
                {t("hello", { name: profile?.display_name || t("user") })}
                <span className="inline-flex items-center gap-1 text-[11px] sm:text-sm font-extrabold px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-white/15 text-white border border-white/25 backdrop-blur-sm shadow-sm">
                  <Star className="w-3 h-3 sm:w-4 sm:h-4" fill="currentColor" />
                  Уровень {currentLevel}
                </span>
              </h1>
              <p className="text-sm sm:text-lg text-white/80 line-clamp-2">
                {t("readyToContinue")}
              </p>
            </div>
          </motion.div>

          {/* Assignments (above white panel) */}
          {user && <StudentAssignments userId={user.id} />}
        </div>

        {/* White panel */}
        <div className="relative -mx-3 sm:-mx-6 bg-background rounded-t-[32px] px-3 sm:px-8 pt-6 sm:pt-8 pb-28 sm:pb-32 flex-1">
          <div className="max-w-6xl mx-auto">




          {isDataLoading ? <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-white" />
            </div> : <>
              {/* Hidden but preserved for future use */}
              <div className="hidden">
                <QuickActions
                  showFavorites={showFavorites}
                  onToggleFavorites={() => setShowFavorites(!showFavorites)}
                  onShowAchievements={() => setShowAchievements(true)}
                />
              </div>



              {/* Main two-column layout */}
              <div className="grid lg:grid-cols-3 gap-4 sm:gap-6 mt-4 sm:mt-6 items-start">
                {/* Left column (2/3): Continue + Fact */}
                <div className="lg:col-span-2 space-y-4 sm:space-y-6">
                  {/* Continue learning — wide horizontal card */}
                  <motion.button
                    onClick={() => recentLesson ? navigate(`/course/${recentLesson.moduleId}?lesson=${recentLesson.lessonId}`) : navigate("/courses")}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    animate={{
                      scale: [1, 1.012, 1],
                      boxShadow: [
                        "0 10px 15px -3px rgba(59, 130, 246, 0.25), 0 4px 6px -4px rgba(59, 130, 246, 0.15)",
                        "0 18px 28px -6px rgba(59, 130, 246, 0.45), 0 10px 12px -5px rgba(59, 130, 246, 0.25)",
                        "0 10px 15px -3px rgba(59, 130, 246, 0.25), 0 4px 6px -4px rgba(59, 130, 246, 0.15)",
                      ],
                    }}
                    transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                    className="w-full text-left relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-primary text-primary-foreground"
                  >
                    <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-primary-foreground/10 pointer-events-none" />
                    <div className="absolute right-20 -bottom-20 w-48 h-48 rounded-full bg-primary-foreground/5 pointer-events-none" />
                    <div className="relative flex items-center gap-6">
                      {recentLesson?.coverImage ? (
                        <img
                          src={recentLesson.coverImage}
                          alt={recentLesson.moduleTitle}
                          className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl object-cover shrink-0 shadow-md"
                        />
                      ) : (
                        <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl bg-primary-foreground/15 flex items-center justify-center shrink-0">
                          <BookOpen className="w-12 h-12 sm:w-16 sm:h-16 text-primary-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-primary-foreground/80 mb-1">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary-foreground" />
                          {t("continueLearning")}
                        </div>
                        <div className="text-xl sm:text-2xl font-black leading-tight truncate">
                          {recentLesson?.moduleTitle ?? t("startFirstCourse" as any) ?? "Начните свой первый курс"}
                        </div>
                        {recentLesson?.languageName && (
                          <div className="text-sm font-semibold text-primary-foreground/75 mt-1 truncate">
                            {recentLesson.languageName}
                          </div>
                        )}
                      </div>
                      <div className="bg-primary-foreground text-primary text-sm font-extrabold px-4 py-3 rounded-xl shadow-md flex items-center gap-2 shrink-0">
                        <Play className="w-4 h-4 fill-current" />
                        <span className="hidden sm:inline">Продолжить</span>
                      </div>
                    </div>
                  </motion.button>

                  {/* 1. Ежедневное повторение = Повторить слова */}
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setReviewChoiceOpen(true)}
                    className="w-full text-left relative overflow-hidden rounded-3xl p-5 shadow-md bg-gradient-to-br from-amber-300 to-yellow-400 text-amber-950"
                  >
                    <div className="absolute -right-4 -top-4 w-24 h-24 rounded-full bg-white/30 pointer-events-none" />
                    <img
                      src={flashcardUser.url}
                      alt=""
                      className="absolute -right-3 top-1/2 -translate-y-1/2 w-40 h-40 object-contain pointer-events-none z-0 drop-shadow-md"
                      width={768}
                      height={768}
                      loading="lazy"
                    />
                    <div className="relative z-10 flex flex-col items-start gap-3 pr-24">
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
                    const sd = streakData?.currentStreak || 0;
                    const nextMilestone = milestones.find((m) => m > sd) ?? sd + 30;
                    const prevMilestone = [...milestones].reverse().find((m) => m <= sd) ?? 0;
                    const streakProgress = Math.min(100, Math.max(0, ((sd - prevMilestone) / Math.max(1, nextMilestone - prevMilestone)) * 100));
                    const week = streakData?.lastWeekActivity || [];
                    const lastActiveIdx = week.map((d) => !!d?.isActive).lastIndexOf(true);
                    const n = new Date(); n.setHours(0,0,0,0);
                    const todayKey = `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,"0")}-${String(n.getDate()).padStart(2,"0")}`;
                    return (
                      <button
                        onClick={() => setShowStreakDetails(true)}
                        className="w-full text-left relative overflow-hidden bg-card rounded-3xl p-4 shadow-kid hover:shadow-lg transition-shadow border border-border/50"
                      >
                        <div className="pointer-events-none absolute -top-16 -right-10 w-44 h-44 rounded-full bg-gradient-to-br from-orange-300/30 via-rose-300/20 to-transparent blur-2xl" />
                        <div className="relative flex items-center gap-3 mb-3">
                          <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: "spring", stiffness: 220, damping: 16 }}
                            className="relative w-12 h-12 shrink-0"
                          >
                            <motion.div
                              animate={{ opacity: [0.55, 0.85, 0.55], scale: [1, 1.08, 1] }}
                              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                              className="absolute inset-0 rounded-full bg-orange-400/50 blur-xl"
                            />
                            <div
                              className="absolute inset-0 rounded-2xl shadow-[0_8px_20px_-6px_rgba(244,63,94,0.55),inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-6px_12px_rgba(120,20,0,0.35)]"
                              style={{ background: "radial-gradient(circle at 30% 25%, #fff7a8 0%, #ffd24d 22%, #ff8a2b 48%, #f43f5e 80%, #b91c1c 100%)" }}
                            />
                            <div className="absolute top-1.5 left-2 w-3 h-2 rounded-full bg-white/70 blur-[2px]" />
                            <motion.div
                              animate={{ y: [0, -1.5, 0, -1, 0], rotate: [-2, 2, -1, 1, -2] }}
                              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                              className="absolute inset-0 flex items-center justify-center"
                            >
                              <Flame className="w-6 h-6 text-white drop-shadow-[0_2px_3px_rgba(180,30,0,0.6)]" fill="white" strokeWidth={1.5} />
                            </motion.div>
                          </motion.div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-2xl font-black leading-none bg-gradient-to-br from-orange-500 to-rose-600 bg-clip-text text-transparent">{sd}</span>
                              <span className="text-[11px] font-bold text-muted-foreground">{sd === 1 ? "день" : sd < 5 ? "дня" : "дней"} подряд</span>
                            </div>
                            <div className="text-[10px] font-semibold text-muted-foreground/80 mt-1">
                              До {nextMilestone} дней: <span className="text-foreground font-bold">{Math.max(0, nextMilestone - sd)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="relative h-2 bg-muted rounded-full overflow-hidden mb-3">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${streakProgress}%` }}
                            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-[0_0_10px_rgba(249,115,22,0.55)]"
                          />
                        </div>
                        <div className="flex gap-1">
                          {["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((lbl, idx) => {
                            const day = week[idx];
                            const isActive = !!day?.isActive;
                            const isToday = day?.date === todayKey;
                            const isLastActive = isActive && idx === lastActiveIdx;
                            return (
                              <div key={lbl} className="flex-1 flex flex-col items-center gap-1">
                                <div className="text-[9px] font-bold text-muted-foreground">{lbl}</div>
                                <div
                                  className={`relative w-7 h-7 rounded-full flex items-center justify-center ${isActive ? (isToday ? "shadow-[0_4px_14px_-2px_rgba(244,63,94,0.6)] ring-2 ring-orange-200" : "shadow-[0_3px_10px_-2px_rgba(249,115,22,0.5)]") : "bg-muted border-2 border-dashed border-border"}`}
                                  style={isActive ? { background: "radial-gradient(circle at 30% 25%, #fff7a8 0%, #ffd24d 22%, #ff8a2b 52%, #f43f5e 85%, #b91c1c 100%)" } : undefined}
                                >
                                  {isLastActive && (
                                    <>
                                      <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.55),inset_0_-4px_8px_rgba(120,20,0,0.35)]" />
                                      <motion.div
                                        animate={{ y: [0, -1, 0, -0.5, 0], rotate: [-3, 3, -1, 2, -3] }}
                                        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                                        className="relative"
                                      >
                                        <Flame className="w-5 h-5 text-white drop-shadow-[0_1px_2px_rgba(180,30,0,0.7)]" fill="white" strokeWidth={1.5} />
                                      </motion.div>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </button>
                    );
                  })()}



                  {/* Favorite Facts (toggle preserved) */}
                  {user && showFavorites && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }}>
                    <Suspense fallback={null}><FavoriteFacts userId={user.id} /></Suspense>
                  </motion.div>}
                </div>

                {/* Right column (1/3): Daily goal + chest / fact */}
                <div className="space-y-4">
                  {/* Daily goal */}
                  <div className="bg-amber-50 dark:bg-amber-950/30 rounded-3xl p-4 shadow-kid flex items-center gap-4 border border-amber-100 dark:border-amber-900/50">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-400 to-pink-500 flex items-center justify-center shadow-md shrink-0">
                      <Target className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">{t("todayGoal")}</div>
                      <div className="text-2xl font-black text-foreground leading-tight mt-0.5">
                        {dailyGoal.earnedXp}
                        <span className="text-xs font-semibold text-muted-foreground"> / {dailyGoal.targetXp} XP</span>
                      </div>
                      <div className="h-1.5 bg-orange-100 dark:bg-orange-900/40 rounded-full mt-2 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-orange-400 to-pink-500 rounded-full" style={{ width: `${Math.min(100, Math.round((dailyGoal.earnedXp / Math.max(1, dailyGoal.targetXp)) * 100))}%` }} />
                      </div>
                      <div className="mt-2 inline-block text-[10px] font-bold text-orange-700 dark:text-orange-300 bg-orange-200/60 dark:bg-orange-900/40 px-2.5 py-0.5 rounded-full">
                        {dailyGoal.earnedXp >= dailyGoal.targetXp ? t("goalReached") : t("startToday")}
                      </div>
                    </div>
                  </div>

                  {user && <CulturalFactCard
                    userId={user.id}
                    goalCompleted={dailyGoal.earnedXp >= dailyGoal.targetXp}
                    onFactLoaded={(fact) => {
                      setDailyFact({
                        fact: fact.fact,
                        emoji: fact.emoji || getFactEmoji(fact.type),
                        languageName: fact.languageName,
                      });
                    }}
                  />}
                </div>
              </div>
            </>}

            {user && (
              <div className="mt-4">
                <MyFeedPosts userId={user.id} />
              </div>
            )}
          </div>
        </div>
      </main>

      

      {/* Daily chest modal */}
      <Suspense fallback={null}>
        <DailyFactModal
          open={showDailyFact}
          targetXp={dailyGoal.targetXp}
          earnedXp={dailyGoal.earnedXp}
          onDismiss={() => setShowDailyFact(false)}
        />
      </Suspense>


      {/* Onboarding Wizard */}
      {showOnboarding && user && profile && (
        <Suspense fallback={null}>
          <OnboardingWizard
            userId={user.id}
            displayName={profile.display_name || t("user")}
            role={(userRoles.includes("teacher") ? "teacher" : userRoles.includes("parent") ? "parent" : "student") as "student" | "parent" | "teacher"}
            onComplete={() => {
              setShowOnboarding(false);
              setProfile(prev => prev ? { ...prev, onboarding_completed: true } : prev);
            }}
          />
        </Suspense>
      )}


      <Dialog open={showStreakDetails} onOpenChange={setShowStreakDetails}>
        <DialogContent className="max-w-md p-0 bg-transparent border-0 shadow-none">
          <StreakCalendar
            streakDays={streakData?.currentStreak || 0}
            longestStreak={streakData?.longestStreak}
            lastWeekActivity={streakData?.lastWeekActivity || []}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={celebrateStreak} onOpenChange={setCelebrateStreak}>
        <DialogContent className="max-w-md p-0 bg-transparent border-0 shadow-none">
          <StreakCalendar
            streakDays={streakData?.currentStreak || 0}
            longestStreak={streakData?.longestStreak}
            lastWeekActivity={streakData?.lastWeekActivity || []}
            celebrate
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showAchievements} onOpenChange={setShowAchievements}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              <h3 className="font-bold text-foreground text-lg">{t("achievements")}</h3>
              <span className="ml-auto text-sm text-muted-foreground">
                {achievements.filter(a => a.earned).length}/{achievements.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              {achievements.map((achievement, index) => (
                <AchievementBadge key={achievement.id} {...achievement} delay={index * 0.03} />
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <ReviewChoiceDialog open={reviewChoiceOpen} onOpenChange={setReviewChoiceOpen} />
    </div>;
};
export default Dashboard;