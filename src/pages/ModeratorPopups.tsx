import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Shield, Trophy, Flame, Sparkles, VolumeX, ArrowLeft, Wand2, GraduationCap } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useIsModerator } from "@/hooks/useIsModerator";
import { LoadingScreen } from "@/components/LoadingScreen";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { StreakCalendar } from "@/components/dashboard/StreakCalendar";
import { AchievementBadge } from "@/components/dashboard/AchievementBadge";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";
import { MagicAnalyzingLoader } from "@/components/courses/MagicAnalyzingLoader";
import { AnalysisResult } from "@/components/courses/AnalysisResult";
import { MagicCourseBuildingLoader } from "@/components/courses/MagicCourseBuildingLoader";
import { SEO } from "@/components/SEO";
import { CorrectionRequests } from "@/components/moderator/CorrectionRequests";

type PopupId =
  | "onboarding_student"
  | "onboarding_parent"
  | "onboarding_teacher"
  | "streak_celebration"
  | "achievements"
  | "tts_unavailable"
  | "language_analyzer"
  | "language_analyzer_result"
  | "mini_course_building"
  | null;


const sampleAnalysis = {
  detected_language: "ja",
  language_name: "Японский",
  topic: "Выходные и хобби",
  difficulty_level: "A2",
  words: [
    { word: "にほんご", translation: "японский язык", transcription: "nihongo", part_of_speech: "noun", difficulty: "A1", example_sentence: "にほんごがすきです。", example_translation: "Мне нравится японский язык." },
    { word: "すきです", translation: "нравится", transcription: "suki desu", part_of_speech: "verb", difficulty: "A1" },
    { word: "ともだち", translation: "друг", transcription: "tomodachi", part_of_speech: "noun", difficulty: "A1" },
    { word: "こうえん", translation: "парк", transcription: "kōen", part_of_speech: "noun", difficulty: "A2" },
    { word: "ほんをよみます", translation: "читаю книгу", transcription: "hon o yomimasu", part_of_speech: "verb", difficulty: "A2" },
  ],
};

const previewAchievements = [
  { id: "first_lesson", icon: "🎯", name: "Первый урок", description: "Пройди свой первый урок", earned: true, earnedAt: "2026-01-01" },
  { id: "streak_3", icon: "🔥", name: "Неделя огня", description: "Держи серию 7 дней", earned: true, earnedAt: "2026-01-05" },
  { id: "words_50", icon: "📚", name: "Полиглот", description: "Выучи 50 слов", earned: false },
  { id: "level_5", icon: "⭐", name: "Пятый уровень", description: "Достигни 5 уровня", earned: false },
];

const buildPreviewWeek = () => {
  const now = new Date();
  const days: {
    date: string;
    exercisesCompleted: number;
    wordsLearned: number;
    earnedXp: number;
    isActive: boolean;
  }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().split("T")[0];
    const active = i <= 4; // last 5 days active
    days.push({
      date: iso,
      exercisesCompleted: active ? 3 : 0,
      wordsLearned: active ? 5 : 0,
      earnedXp: active ? 40 : 0,
      isActive: active,
    });
  }
  return days;
};

interface PopupMeta {
  id: Exclude<PopupId, null>;
  title: string;
  description: string;
  trigger: string;
  file: string;
  icon: React.ReactNode;
  accent: string;
}

const popups: PopupMeta[] = [
  {
    id: "onboarding_student",
    title: "Онбординг — Ученик",
    description:
      "6 шагов для ученика: приветствие, выбор языка, уровень, цели обучения, источник материалов, старт.",
    trigger: "При первом входе, если у пользователя роль «student».",
    file: "src/components/onboarding/OnboardingWizard.tsx",
    icon: <Sparkles className="w-5 h-5" />,
    accent: "from-primary/20 to-accent/20",
  },
  {
    id: "onboarding_parent",
    title: "Онбординг — Родитель",
    description:
      "6 шагов для родителя: приветствие, язык, уровень и цели ребёнка, источник материалов, старт.",
    trigger: "При первом входе, если у пользователя роль «parent».",
    file: "src/components/onboarding/OnboardingWizard.tsx",
    icon: <Sparkles className="w-5 h-5" />,
    accent: "from-pink-400/20 to-primary/20",
  },
  {
    id: "onboarding_teacher",
    title: "Онбординг — Преподаватель",
    description:
      "5 шагов для преподавателя: приветствие, язык, кого обучает и формат работы, источник материалов, старт.",
    trigger: "При первом входе, если у пользователя роль «teacher».",
    file: "src/components/onboarding/OnboardingWizard.tsx",
    icon: <GraduationCap className="w-5 h-5" />,
    accent: "from-yellow-400/20 to-primary/20",
  },

  {
    id: "streak_celebration",
    title: "Праздник страйка",
    description:
      "Календарь недели с горящей клеткой сегодняшнего дня — поздравляет с продлением серии.",
    trigger: "Один раз в день, когда пользователь продлил страйк (event `streak:extended`).",
    file: "src/components/dashboard/StreakCelebration.tsx",
    icon: <Flame className="w-5 h-5" />,
    accent: "from-orange-500/20 to-yellow-500/20",
  },
  {
    id: "achievements",
    title: "Достижения",
    description:
      "Сетка бейджей: заработанные и заблокированные, с иконками и описанием условия.",
    trigger: "Открывается по кнопке «Достижения» в личном кабинете.",
    file: "src/pages/Dashboard.tsx (Dialog achievements) + AchievementBadge.tsx",
    icon: <Trophy className="w-5 h-5" />,
    accent: "from-yellow-400/20 to-amber-500/20",
  },
  {
    id: "tts_unavailable",
    title: "Озвучка недоступна",
    description:
      "Сообщение с грустной капибарой: озвучка пока работает только для английского.",
    trigger: "При попытке озвучить слово на языке без TTS-поддержки.",
    file: "src/components/courses/TTSUnavailableDialog.tsx",
    icon: <VolumeX className="w-5 h-5" />,
    accent: "from-blue-400/20 to-cyan-500/20",
  },
  {
    id: "language_analyzer",
    title: "Анализ языка — процесс",
    description:
      "Заглавное окно «ТОЛКЪ готов сделать курс для тебя» с анимированным лоадером и сменой волшебных фраз.",
    trigger: "Пока идёт анализ текста/файла (кнопка «Начать анализ» на странице «Курсы»).",
    file: "src/pages/Courses.tsx (Dialog showAnalyzer) + MagicAnalyzingLoader.tsx",
    icon: <Sparkles className="w-5 h-5" />,
    accent: "from-primary/20 to-fuchsia-500/20",
  },
  {
    id: "language_analyzer_result",
    title: "Анализ языка — результат",
    description:
      "Итог анализа: карточки языка/темы/уровня, список слов и выбор «Создай мини-курс» или «Сделаю сам».",
    trigger: "После завершения анализа текста или файла.",
    file: "src/components/courses/AnalysisResult.tsx",
    icon: <Wand2 className="w-5 h-5" />,
    accent: "from-violet-500/20 to-sky-500/20",
  },
  {
    id: "mini_course_building",
    title: "Генерация мини-курса",
    description:
      "Магическая карта уроков: круглые узлы (жёлтый / синий / оранжевый) появляются сверху вниз и соединяются извилистой линией — как настоящая карта уроков.",
    trigger: "Пока идёт генерация мини-курса (кнопка «Сгенерировать мини-курс»).",
    file: "src/components/courses/MiniCourseGenerator.tsx + MagicCourseBuildingLoader.tsx",
    icon: <GraduationCap className="w-5 h-5" />,
    accent: "from-yellow-400/20 to-blue-500/20",
  },
];


export default function ModeratorPopups() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { isModerator, loading: roleLoading } = useIsModerator();
  const [active, setActive] = useState<PopupId>(null);

  const weekData = useMemo(buildPreviewWeek, []);

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!roleLoading && user && !isModerator) navigate("/dashboard");
  }, [roleLoading, isModerator, user, navigate]);

  if (authLoading || roleLoading || !user) return <LoadingScreen />;
  if (!isModerator) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/30 pb-24">
      <SEO
        title="Модерация всплывающих окон — ТОЛКЪ"
        description="Внутренний инструмент для просмотра и редактирования коммуникации с пользователем."
        path="/moderator/popups"
        noindex
      />

      <header className="border-b border-border/60 bg-card/60 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-foreground truncate">
                Модерация всплывающих окон
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground truncate">
                Внутренний инструмент. Виден только пользователям с ролью «moderator».
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate(-1)} className="gap-1 shrink-0">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Назад</span>
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6 p-4 rounded-2xl bg-muted/40 border border-border/60 text-sm text-muted-foreground">
          Здесь собраны все всплывающие окна, которые видит пользователь во время
          обучения. Ежедневные «факты» намеренно исключены — они генерируются каждый
          день и не подлежат ручному редактированию из этой вкладки.
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {popups.map((p) => (
            <div
              key={p.id}
              className={`rounded-2xl border border-border/60 bg-gradient-to-br ${p.accent} p-5 flex flex-col`}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-9 h-9 rounded-xl bg-card/70 backdrop-blur flex items-center justify-center text-foreground">
                  {p.icon}
                </div>
                <h2 className="font-bold text-foreground text-base sm:text-lg">
                  {p.title}
                </h2>
              </div>
              <p className="text-sm text-foreground/80 mb-2">{p.description}</p>
              <p className="text-xs text-muted-foreground mb-1">
                <span className="font-semibold text-foreground/70">Когда:</span>{" "}
                {p.trigger}
              </p>
              <p className="text-xs text-muted-foreground mb-4 font-mono break-all">
                {p.file}
              </p>
              <div className="mt-auto">
                <Button
                  size="sm"
                  className="w-full rounded-xl"
                  onClick={() => setActive(p.id)}
                >
                  Показать окно
                </Button>
              </div>
            </div>
          ))}
        </div>

        <CorrectionRequests />
      </main>


      {/* Onboarding previews per role */}
      {(active === "onboarding_student" || active === "onboarding_parent" || active === "onboarding_teacher") && user && (
        <OnboardingWizard
          userId={user.id}
          displayName="Модератор"
          role={active === "onboarding_teacher" ? "teacher" : active === "onboarding_parent" ? "parent" : "student"}
          onComplete={() => setActive(null)}
          previewMode
        />
      )}


      {/* Streak Celebration preview */}
      <Dialog
        open={active === "streak_celebration"}
        onOpenChange={(o) => !o && setActive(null)}
      >
        <DialogContent className="max-w-md p-0 bg-transparent border-0 shadow-none">
          <StreakCalendar
            streakDays={5}
            longestStreak={12}
            lastWeekActivity={weekData}
            celebrate
          />
        </DialogContent>
      </Dialog>

      {/* Achievements preview */}
      <Dialog
        open={active === "achievements"}
        onOpenChange={(o) => !o && setActive(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              <h3 className="font-bold text-foreground text-lg">Достижения</h3>
              <span className="ml-auto text-sm text-muted-foreground">
                {previewAchievements.filter((a) => a.earned).length}/
                {previewAchievements.length}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
              {previewAchievements.map((a, i) => (
                <AchievementBadge key={a.id} {...a} delay={i * 0.03} />
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* TTS Unavailable preview */}
      <TTSUnavailableDialog
        open={active === "tts_unavailable"}
        onOpenChange={(o) => !o && setActive(null)}
      />

      {/* Language Analyzer — processing */}
      <Dialog
        open={active === "language_analyzer"}
        onOpenChange={(o) => !o && setActive(null)}
      >
        <DialogContent className="sm:max-w-3xl w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] p-0 gap-0 border-0 sm:border overflow-hidden rounded-none sm:rounded-xl flex flex-col">
          <DialogHeader className="shrink-0 px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground space-y-0 relative overflow-hidden">
            <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.4) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,255,255,0.2) 0%, transparent 50%)" }} />
            <DialogTitle className="relative flex items-center gap-3 text-primary-foreground">
              <motion.div
                className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-sm shadow-lg shrink-0"
                animate={{ rotate: [0, -8, 8, -6, 6, 0], scale: [1, 1.08, 1] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <Sparkles className="w-6 h-6 text-white" />
              </motion.div>
              <div className="flex-1 min-w-0 text-left">
                <span className="text-lg sm:text-xl font-extrabold leading-tight block truncate">
                  ТОЛКЪ готов сделать курс для тебя
                </span>
                <span className="text-xs sm:text-sm font-normal text-white/80 mt-0.5 block truncate">
                  Вставь текст или загрузи файл — дальше магия ✨
                </span>
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="relative flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
            <MagicAnalyzingLoader />
          </div>
        </DialogContent>
      </Dialog>

      {/* Language Analyzer — result */}
      <Dialog
        open={active === "language_analyzer_result"}
        onOpenChange={(o) => !o && setActive(null)}
      >
        <DialogContent className="sm:max-w-3xl w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] p-0 gap-0 border-0 sm:border overflow-hidden rounded-none sm:rounded-xl flex flex-col">
          <DialogHeader className="shrink-0 px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 bg-gradient-to-br from-primary via-primary to-primary/80 text-primary-foreground space-y-0 relative overflow-hidden">
            <DialogTitle className="relative flex items-center gap-3 text-primary-foreground">
              <div className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-sm shrink-0">
                <Wand2 className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <span className="text-lg sm:text-xl font-extrabold leading-tight block truncate">
                  ТОЛКЪ готов сделать курс для тебя
                </span>
                <span className="text-xs sm:text-sm font-normal text-white/80 mt-0.5 block truncate">
                  Слова собраны — выбери, как продолжить ✨
                </span>
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
            <AnalysisResult
              data={sampleAnalysis}
              selectedWords={sampleAnalysis.words.map((w) => w.word)}
              onToggleWord={() => {}}
              onSelectAll={() => {}}
              onDeselectAll={() => {}}
              onAddToCourse={() => {}}
              onCreateMiniCourse={() => {}}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Mini-course building preview */}
      <Dialog
        open={active === "mini_course_building"}
        onOpenChange={(o) => !o && setActive(null)}
      >
        <DialogContent className="sm:max-w-3xl w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] p-0 gap-0 border-0 sm:border overflow-hidden rounded-none sm:rounded-xl flex flex-col">
          <DialogHeader className="shrink-0 px-5 pt-6 pb-5 sm:px-7 sm:pt-7 sm:pb-6 bg-gradient-to-br from-violet-600 via-fuchsia-500 to-sky-500 text-white space-y-0 relative overflow-hidden">
            <DialogTitle className="relative flex items-center gap-3 text-white">
              <motion.div
                className="p-2.5 rounded-2xl bg-white/20 backdrop-blur-sm shadow-lg shrink-0"
                animate={{ rotate: [0, -8, 8, -6, 6, 0], scale: [1, 1.08, 1] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              >
                <GraduationCap className="w-6 h-6 text-white" />
              </motion.div>
              <div className="flex-1 min-w-0 text-left">
                <span className="text-lg sm:text-xl font-extrabold leading-tight block truncate">
                  ТОЛКЪ строит карту уроков
                </span>
                <span className="text-xs sm:text-sm font-normal text-white/80 mt-0.5 block truncate">
                  Уроки один за другим появляются и соединяются ✨
                </span>
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="relative flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6">
            <MagicCourseBuildingLoader lessonCount={4} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
