import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Globe, Rocket, ChevronRight, BookOpen, Check, Sparkles, GraduationCap, Users, FileText, Wand2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { MagicCourseBuildingLoader } from "@/components/courses/MagicCourseBuildingLoader";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import {
  getLanguageDisplayName,
  getLanguageEnglishName,
  getCanonicalLanguageCode,
  getLanguageCodeAliases,
  resolveLanguageLabel,
} from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";
import {
  recommendationService,
  type PersonalizationResult,
} from "@/services/recommendationService";
import type { FeedPost } from "@/services/feedService";
import { FeedPostCard } from "@/components/feed/FeedPostCard";



export type OnboardingRole = "student" | "parent" | "teacher";

interface OnboardingWizardProps {
  userId: string;
  displayName: string;
  onComplete: () => void;
  previewMode?: boolean;
  role?: OnboardingRole;
}

const dailyGoalOptions = [
  { minutes: 5, words: 5, xp: 30, label: "Легко", description: "5 мин / день", icon: "🌱" },
  { minutes: 10, words: 10, xp: 50, label: "Обычно", description: "10 мин / день", icon: "🌿" },
  { minutes: 15, words: 15, xp: 80, label: "Серьёзно", description: "15 мин / день", icon: "🌳" },
  { minutes: 20, words: 20, xp: 100, label: "Интенсивно", description: "20 мин / день", icon: "🔥" },
];

// Fallback list, used only if language profiles can't be loaded from the DB.
const FALLBACK_LANGUAGES: string[] = [
  "tt", "ba", "crh", "che", "chv", "sah", "tyv", "udm", "kpv", "mhr",
  "oss", "kbd", "krc", "xal", "ava", "bua",
  "en", "es", "fr", "de", "it", "zh", "ja", "ko", "ar", "tr",
  "kk", "ky", "uz", "az", "hy", "ka",
];

type PlatformLanguageOption = {
  code: string;        // canonical code
  label: string;
  profileId?: string;  // existing language profile (base/standard variant preferred)
  hasBase?: boolean;   // true when profileId points at a base/standard profile
};


// Level & goals content varies by role
type LevelOption = { code: string; label: string; emoji: string };
type GoalOption = { code: string; label: string; emoji: string };

const LEVELS_BY_ROLE: Record<OnboardingRole, LevelOption[]> = {
  student: [
    { code: "zero", label: "Начинаю с нуля", emoji: "🌱" },
    { code: "few_words", label: "Знаю несколько слов", emoji: "🌿" },
    { code: "basic", label: "Могу говорить простыми фразами", emoji: "🌳" },
    { code: "confident", label: "Хорошо говорю, хочу расти дальше", emoji: "🚀" },
  ],
  parent: [
    { code: "zero", label: "Начинает с нуля", emoji: "🌱" },
    { code: "few_words", label: "Знает несколько слов", emoji: "🌿" },
    { code: "basic", label: "Говорит простыми фразами", emoji: "🌳" },
    { code: "confident", label: "Уверенно говорит", emoji: "🚀" },
  ],
  teacher: [],
};

const GOALS_BY_ROLE: Record<Exclude<OnboardingRole, "teacher">, GoalOption[]> = {
  student: [
    { code: "work", label: "Работа", emoji: "💼" },
    { code: "study", label: "Учёба", emoji: "🎓" },
    { code: "travel", label: "Путешествия", emoji: "✈️" },
    { code: "daily", label: "Быт и общение", emoji: "💬" },
    { code: "family", label: "Семья и родные", emoji: "❤️" },
    { code: "media", label: "Кино, книги, музыка", emoji: "🎬" },
    { code: "curiosity", label: "Просто интересно", emoji: "✨" },
  ],
  parent: [
    { code: "school", label: "Школа", emoji: "🏫" },
    { code: "grandparents", label: "Разговор с бабушкой и дедушкой", emoji: "👵" },
    { code: "family_travel", label: "Путешествия семьёй", emoji: "✈️" },
    { code: "media_kids", label: "Мультфильмы и книжки", emoji: "🎬" },
    { code: "development", label: "Общее развитие", emoji: "🧠" },
    { code: "heritage", label: "Сохранить родной язык", emoji: "🌍" },
  ],
};

const TEACHER_AUDIENCE: GoalOption[] = [
  { code: "preschool", label: "Дошкольники (3–6)", emoji: "🧸" },
  { code: "primary", label: "Младшие школьники (7–10)", emoji: "🎒" },
  { code: "teens", label: "Подростки (11–17)", emoji: "🎧" },
  { code: "adults", label: "Взрослые", emoji: "👤" },
  { code: "parents_kids", label: "Родители со своими детьми", emoji: "👨‍👩‍👧" },
];

const TEACHER_FORMAT: GoalOption[] = [
  { code: "solo", label: "Индивидуально", emoji: "🧑‍🏫" },
  { code: "small_group", label: "Малые группы", emoji: "👥" },
  { code: "school_class", label: "Классы в школе", emoji: "🏫" },
  { code: "online_tutor", label: "Онлайн-репетитор", emoji: "💻" },
  { code: "heritage", label: "Курсы для родного языка / наследственные ученики", emoji: "🌍" },
];

export function OnboardingWizard({
  userId,
  displayName,
  onComplete,
  previewMode = false,
  role = "student",
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [selectedGoal] = useState(1); // default "Обычно"
  const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [selectedAudience, setSelectedAudience] = useState<string[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<string[]>([]);
  const [selectedMaterialMode, setSelectedMaterialMode] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [suggestions, setSuggestions] = useState<FeedPost[]>([]);
  const [suggestCourseId, setSuggestCourseId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addingAll, setAddingAll] = useState(false);
  const [expandedSuggestion, setExpandedSuggestion] = useState<string | null>(null);

  const [languageOptions, setLanguageOptions] = useState<PlatformLanguageOption[]>([]);
  const [isLoadingLanguages, setIsLoadingLanguages] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();
  const uiLang = getPlatformLanguage();

  const isTeacher = role === "teacher";
  const totalSteps = isTeacher ? 4 : 5;

  // Load the real set of language profiles available on the platform.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsLoadingLanguages(true);
      try {
        const { data, error } = await supabase
          .from("language_profiles")
          .select("id, language_code, language_name, language_variant, is_confirmed")
          .order("language_name");
        if (error) throw error;

        const map = new Map<string, PlatformLanguageOption>();
        for (const p of data || []) {
          const code = getCanonicalLanguageCode(p.language_code);
          if (!code) continue;
          const label = resolveLanguageLabel(code, p.language_name, uiLang);
          const isBase = !p.language_variant;
          const prev = map.get(code);
          if (!prev) {
            // Any existing profile is a valid anchor; base/standard is preferred.
            map.set(code, { code, label, profileId: p.id, hasBase: isBase });
          } else if (!prev.hasBase && isBase) {
            map.set(code, { ...prev, label, profileId: p.id, hasBase: true });
          }
        }
        const options = Array.from(map.values()).sort((a, b) =>
          a.label.localeCompare(b.label, uiLang === "ru" ? "ru" : "en")
        );
        if (!cancelled) {
          setLanguageOptions(
            options.length
              ? options
              : FALLBACK_LANGUAGES.map((c) => ({
                  code: c,
                  label: getLanguageDisplayName(c, uiLang),
                }))
          );
        }
      } catch (e) {
        console.error("Error loading language profiles:", e);
        if (!cancelled) {
          setLanguageOptions(
            FALLBACK_LANGUAGES.map((c) => ({ code: c, label: getLanguageDisplayName(c, uiLang) }))
          );
        }
      } finally {
        if (!cancelled) setIsLoadingLanguages(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uiLang]);

  const profileIdByCode = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of languageOptions) if (o.profileId) m.set(o.code, o.profileId);
    return m;
  }, [languageOptions]);

  const toggleFrom = (list: string[], code: string) =>
    list.includes(code) ? list.filter(c => c !== code) : [...list, code];

  const ensureLanguageAndCourse = async (code: string): Promise<string | null> => {
    const canonical = getCanonicalLanguageCode(code) || code;
    // Store the canonical English name in the DB; UI labels are localized on render.
    const name = getLanguageEnglishName(canonical) || canonical.toUpperCase();

    // 1) Profile already known from the loaded list
    let profileId = profileIdByCode.get(canonical);

    // 2) Otherwise look up any profile stored under an equivalent code
    if (!profileId) {
      const { data: existing } = await supabase
        .from("language_profiles")
        .select("id, language_variant")
        .in("language_code", getLanguageCodeAliases(canonical))
        .order("language_variant", { ascending: true, nullsFirst: true })
        .limit(1)
        .maybeSingle();
      profileId = existing?.id as string | undefined;
    }

    if (!profileId) {
      const { data: created, error: profErr } = await supabase
        .from("language_profiles")
        .insert({
          language_code: canonical,
          language_name: name,

          is_confirmed: true,
          created_by: userId,
        })
        .select("id")
        .single();
      if (profErr) throw profErr;
      profileId = created.id;
    }

    const { data: existingCourse } = await supabase
      .from("courses")
      .select("id")
      .eq("owner_id", userId)
      .eq("language_profile_id", profileId)
      .limit(1)
      .maybeSingle();

    if (existingCourse?.id) return existingCourse.id;

    const { data: createdCourse, error: courseErr } = await supabase
      .from("courses")
      .insert({
        owner_id: userId,
        name,
        description: "Мой стартовый курс",
        cover_color: "#6366f1",
        language_profile_id: profileId,
      })
      .select("id")
      .single();
    if (courseErr) throw courseErr;
    return createdCourse?.id ?? null;
  };


  const handleFinish = async (opts?: { openAnalyzer?: boolean }) => {
    if (previewMode) {
      onComplete();
      return;
    }
    setIsFinishing(true);
    try {
      const goal = dailyGoalOptions[selectedGoal];
      const today = new Date().toISOString().split("T")[0];

      const profileUpdate: Record<string, unknown> = {
        onboarding_completed: true,
        daily_xp_goal: goal.xp,
      };
      if (isTeacher) {
        profileUpdate.teaching_audience = selectedAudience;
        profileUpdate.teaching_format = selectedFormat;
      } else {
        if (selectedLevel) profileUpdate.proficiency_level = selectedLevel;
        profileUpdate.learning_goals = selectedGoals;
      }
      if (selectedMaterialMode) {
        profileUpdate.learning_material_mode = selectedMaterialMode;
      }
      // Persist the chosen language so teachers see it on the student card.
      if (selectedLanguage) {
        profileUpdate.learning_language = selectedLanguage;
      }

      await Promise.all([
        supabase.from("daily_goals").upsert({
          user_id: userId,
          date: today,
          target_xp: goal.xp,
        }, { onConflict: "user_id,date" }),
        supabase.from("profiles").update(profileUpdate).eq("id", userId),
      ]);

      let personalization: PersonalizationResult | null = null;

      if (selectedLanguage) {
        try {
          const courseId = await ensureLanguageAndCourse(selectedLanguage);
          if (!opts?.openAnalyzer) {
            setIsBuilding(true);
            const languageName = getLanguageDisplayName(selectedLanguage, uiLang);

            // 1) Research the library first.
            const research = await recommendationService.researchOnboardingMatches(
              userId,
              languageName,
              { languageCode: selectedLanguage, courseId },
            );

            if (research.posts.length > 0) {
              // Show the found modules with the same cards as the Feed tab.
              setSuggestions(research.posts);
              setSuggestCourseId(research.courseId ?? courseId ?? null);
              setIsBuilding(false);
              setIsFinishing(false);
              return { picker: true };
            }

            // 2) Nothing suitable — generate silently, staying on the loader.
            const generated = await recommendationService.generateStarterFromProfile(
              userId,
              languageName,
              { languageCode: selectedLanguage, courseId: research.courseId ?? courseId },
            );
            personalization = {
              courseId: research.courseId ?? courseId,
              recommendedCount: 0,
              generated: Boolean(generated.moduleId),
              awaitingUserMaterial: false,
              error: generated.error,
            };
          }
        } catch (e) {
          console.error("Failed to personalize after onboarding:", e);
        }
      }

      onComplete();

      const personalizationMessage = opts?.openAnalyzer
        ? "Открываю анализ языка..."
        : personalization?.awaitingUserMaterial
          ? "Курс создан — добавьте свой материал, и мы соберём уроки"
          : personalization?.recommendedCount
            ? `Подобрали ${personalization.recommendedCount} материалов под ваши интересы`
            : personalization?.generated
              ? "Собрали для вас стартовый модуль"
              : personalization?.error
                ? "Курс создан, но подобрать материал не удалось — попробуйте ещё раз в разделе «Курсы»"
                : "Всё готово к обучению!";


      toast({
        title: "Добро пожаловать! 🎉",
        description: personalizationMessage,
      });

      if (opts?.openAnalyzer) {
        navigate("/courses", { state: { openLanguageAnalyzer: true } });
      }
    } catch (error) {
      console.error("Onboarding error:", error);
      onComplete();
    } finally {
      setIsBuilding(false);
      setIsFinishing(false);
    }
    return { picker: false };
  };

  const addSuggestion = async (post: FeedPost) => {
    if (!suggestCourseId || addedIds.includes(post.id)) return;
    setAddingId(post.id);
    const id = await recommendationService.addSuggestedModule(post.id, suggestCourseId);
    setAddingId(null);
    if (id) {
      setAddedIds((prev) => [...prev, post.id]);
    } else {
      toast({ title: "Не удалось добавить модуль", variant: "destructive" });
    }
  };

  const addAllSuggestions = async () => {
    setAddingAll(true);
    for (const post of suggestions) {
      if (!addedIds.includes(post.id)) {
        // eslint-disable-next-line no-await-in-loop
        await addSuggestion(post);
      }
    }
    setAddingAll(false);
  };

  const finishPicker = () => {
    setSuggestions([]);
    onComplete();
    toast({
      title: "Добро пожаловать! 🎉",
      description: addedIds.length
        ? `Добавили ${addedIds.length} ${addedIds.length === 1 ? "модуль" : "модуля"} в ваши курсы`
        : "Всё готово к обучению!",
    });
    navigate("/courses");
  };

  // Last step: act on the selected material mode without an extra "Всё готово" screen.
  const handleMaterialContinue = async () => {
    if (previewMode) {
      onComplete();
      return;
    }
    if (selectedMaterialMode === "own_material") {
      // Analyzer flow: text analysis -> word confirmation -> mini-course
      await handleFinish({ openAnalyzer: true });
      return;
    }
    const result = await handleFinish();
    if (!result?.picker) navigate("/courses");
  };



  const handleAnalyzeMissingLanguage = () => {
    void handleFinish({ openAnalyzer: true });
  };

  // ---------- Step: Level (student/parent) ----------
  const LevelStep = () => {
    const levels = LEVELS_BY_ROLE[role as "student" | "parent"];
    const levelTitle = role === "parent"
      ? "Мой ребёнок знает язык на уровне:"
      : "На каком уровне ты сейчас?";

    return (
      <motion.div key="level" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
        <div>
          <h2 className="text-lg sm:text-xl font-black text-foreground mb-1">{levelTitle}</h2>
          <p className="text-xs text-muted-foreground mb-4">Выбери один вариант</p>
          <div className="grid grid-cols-1 gap-2.5">
            {levels.map((l) => {
              const active = selectedLevel === l.code;
              return (
                <motion.button
                  key={l.code}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => setSelectedLevel(l.code)}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all flex items-center gap-3 ${
                    active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
                  }`}
                >
                  <span className="text-2xl shrink-0">{l.emoji}</span>
                  <span className="text-sm sm:text-base font-medium text-foreground flex-1">{l.label}</span>
                  {active && <Check className="w-5 h-5 text-primary shrink-0" />}
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  };

  // ---------- Step: Goals (student/parent) ----------
  const GoalsStep = () => {
    const goals = GOALS_BY_ROLE[role as "student" | "parent"];
    const goalsTitle = role === "parent"
      ? "Зачем ребёнку язык?"
      : "Зачем тебе язык?";

    return (
      <motion.div key="goals" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
        <div>
          <h2 className="text-lg sm:text-xl font-black text-foreground mb-1">{goalsTitle}</h2>
          <p className="text-xs text-muted-foreground mb-4">Можно выбрать несколько</p>
          <div className="grid grid-cols-2 gap-2.5">
            {goals.map((g) => {
              const active = selectedGoals.includes(g.code);
              return (
                <motion.button
                  key={g.code}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedGoals(prev => toggleFrom(prev, g.code))}
                  className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2 min-w-0 ${
                    active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
                  }`}
                >
                  <span className="text-lg shrink-0">{g.emoji}</span>
                  <span className="text-xs sm:text-sm font-medium text-foreground leading-tight flex-1">{g.label}</span>
                  {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  };

  // ---------- Step: Material source selection ----------
  const MaterialModeStep = () => {
    const ownMaterialLabel = role === "student"
      ? "У меня есть материал, по которому хочу учиться"
      : "У меня есть материал, по которому хочу учить";

    const options = [
      { code: "own_material", label: ownMaterialLabel, icon: FileText },
      { code: "suggest_course", label: "Подбери мне курс", icon: Wand2 },
    ];

    return (
      <motion.div key="material" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
        <div>
          <h2 className="text-lg sm:text-xl font-black text-foreground mb-1">С чего начнём?</h2>
          <p className="text-xs text-muted-foreground mb-4">Выбери один вариант</p>
          <div className="grid grid-cols-1 gap-3">
            {options.map((opt) => {
              const active = selectedMaterialMode === opt.code;
              const Icon = opt.icon;
              return (
                <motion.button
                  key={opt.code}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => setSelectedMaterialMode(opt.code)}
                  className={`p-4 rounded-xl border-2 text-left transition-all flex items-center gap-3 ${
                    active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${active ? "bg-primary/10" : "bg-muted"}`}>
                    <Icon className={`w-5 h-5 ${active ? "text-primary" : "text-muted-foreground"}`} />
                  </div>
                  <span className="text-sm sm:text-base font-medium text-foreground flex-1">{opt.label}</span>
                  {active && <Check className="w-5 h-5 text-primary shrink-0" />}
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  };


  // ---------- Step: Teacher audience & format ----------
  const TeacherAudienceStep = () => (
    <motion.div key="teacher-aud" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
      <div className="space-y-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <GraduationCap className="w-5 h-5 text-primary" />
            <h2 className="text-lg sm:text-xl font-black text-foreground">Кого ты обучаешь?</h2>
          </div>
          <p className="text-xs text-muted-foreground mb-3">Можно выбрать несколько</p>
          <div className="grid grid-cols-1 gap-2">
            {TEACHER_AUDIENCE.map((a) => {
              const active = selectedAudience.includes(a.code);
              return (
                <motion.button
                  key={a.code}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => setSelectedAudience(prev => toggleFrom(prev, a.code))}
                  className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-3 ${
                    active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
                  }`}
                >
                  <span className="text-xl shrink-0">{a.emoji}</span>
                  <span className="text-sm sm:text-base font-medium text-foreground flex-1">{a.label}</span>
                  {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                </motion.button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-5 h-5 text-primary" />
            <h3 className="text-base sm:text-lg font-black text-foreground">Формат работы</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-3">Можно выбрать несколько</p>
          <div className="grid grid-cols-2 gap-2">
            {TEACHER_FORMAT.map((f) => {
              const active = selectedFormat.includes(f.code);
              return (
                <motion.button
                  key={f.code}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedFormat(prev => toggleFrom(prev, f.code))}
                  className={`p-2.5 rounded-xl border-2 text-left transition-all flex items-center gap-2 min-w-0 ${
                    active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
                  }`}
                >
                  <span className="text-lg shrink-0">{f.emoji}</span>
                  <span className="text-xs sm:text-sm font-medium text-foreground leading-tight flex-1">{f.label}</span>
                  {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );

  const steps = [
    // Step 0: Welcome
    <motion.div key="welcome" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.4, ease: "easeOut" }} className="text-center">
      <div className="mb-6 -mx-2 relative">
        <MagicCourseBuildingLoader lessonCount={3} size="md" />
      </div>
      <h2 className="text-2xl sm:text-3xl font-black text-foreground mb-3">
        Привет, {displayName}! 👋
      </h2>
      <p className="text-muted-foreground text-base sm:text-lg mb-4">
        Добро пожаловать в <span className="font-bold text-primary">ТОЛКЪ</span> — платформу для изучения языков народов России и мира!
      </p>
      <p className="text-muted-foreground text-sm sm:text-base">
        Давай настроим твоё обучение за пару шагов ✨
      </p>
    </motion.div>,

    // Step 1: Language selection
    <motion.div key="language" initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -50 }}>
      <div className="rounded-2xl border border-border bg-muted/30 overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 bg-card border-b border-border">
          <div className="w-9 h-9 bg-secondary/20 rounded-xl flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-secondary" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground leading-tight">Выбери язык</h2>
            <p className="text-xs text-muted-foreground truncate">Доступные на платформе</p>
          </div>
        </div>

        <div className="p-3">
          {isLoadingLanguages ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground">Загружаем доступные языки…</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[38vh] overflow-y-auto pr-1 -mr-1">
              {languageOptions.map(({ code, label }) => {
                const flag = getLanguageFlagUrl(code);
                const active = selectedLanguage === code;
                return (
                  <motion.button
                    key={code}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSelectedLanguage(code)}
                    className={`p-2.5 rounded-xl border-2 text-left transition-all flex items-center gap-2 min-w-0 ${
                      active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
                    }`}
                  >
                    {flag ? (
                      <img src={flag} alt="" className="w-6 h-6 rounded-full object-cover shrink-0" loading="lazy" />
                    ) : (
                      <Globe className="w-6 h-6 text-muted-foreground shrink-0" />
                    )}
                    <span className="text-sm font-medium text-foreground truncate flex-1">{label}</span>
                    {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>


        <div className="px-4 py-3 border-t border-border bg-card">
          <div className="flex items-start gap-2.5 mb-2.5">
            <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-muted-foreground leading-snug">
              <span className="font-semibold text-foreground">Нет твоего языка?</span> Не беда — <span className="font-bold text-primary">ТОЛКЪ</span> проанализирует его и создаст мини-курс из твоего текста.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleAnalyzeMissingLanguage}
            disabled={isFinishing}
            className="w-full rounded-xl gap-2 border-primary/40 text-primary hover:bg-primary/5"
          >
            <Sparkles className="w-4 h-4" />
            Проанализировать язык
          </Button>
        </div>
      </div>
    </motion.div>,

    // Step 2: Level (student/parent) OR Teacher audience+format
    isTeacher ? <TeacherAudienceStep key="s2" /> : <LevelStep key="s2" />,

    // Step 3 (student/parent only): Goals
    ...(!isTeacher ? [<GoalsStep key="s3" />] : []),

    // Step 4 (student/parent) OR Step 3 (teacher): Material source
    <MaterialModeStep key="material" />,
  ];


  const canGoNext = (() => {
    if (step === 1) return !!selectedLanguage;
    if (step === 2) {
      if (isTeacher) return selectedAudience.length > 0;
      return !!selectedLevel;
    }
    if (step === 3) {
      if (isTeacher) return !!selectedMaterialMode;
      return selectedGoals.length > 0;
    }
    if (step === 4 && !isTeacher) return !!selectedMaterialMode;
    return true;
  })();


  if (suggestions.length > 0) {
    return (
      <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md sm:max-w-lg bg-card rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        >
          <div className="px-6 pt-6 pb-3 shrink-0">
            <h3 className="text-xl font-black text-foreground">Что интересно изучить?</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Мы нашли готовые материалы под ваш язык, уровень и цели
            </p>
          </div>

          <div className="px-4 pb-4 flex-1 overflow-y-auto space-y-3 bg-muted/30">
            {suggestions.map((post) => (
              <FeedPostCard
                key={post.id}
                post={post}
                compact
                expanded={expandedSuggestion === post.id}
                added={addedIds.includes(post.id)}
                addBusy={addingId === post.id}
                addLabel="Добавить себе"
                onAdd={() => void addSuggestion(post)}
                onTogglePreview={() =>
                  setExpandedSuggestion((prev) => (prev === post.id ? null : post.id))
                }
              />
            ))}
          </div>

          <div className="flex items-center gap-2 px-6 py-4 border-t border-border/60 shrink-0">
            <Button
              variant="outline"
              className="flex-1 rounded-2xl h-11"
              onClick={() => void addAllSuggestions()}
              disabled={addingAll || addedIds.length === suggestions.length}
            >
              {addingAll && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Добавить всё
            </Button>
            <Button className="flex-1 rounded-2xl h-11" onClick={finishPicker} disabled={addingAll}>
              Готово
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }


  if (isBuilding) {
    return (
      <div className="fixed inset-0 z-[100] bg-background/90 backdrop-blur-sm flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md sm:max-w-lg bg-card rounded-3xl shadow-2xl overflow-hidden p-6 text-center"
        >
          <MagicCourseBuildingLoader lessonCount={3} />
          <h3 className="text-xl font-black text-foreground mt-4">Собираем твой мини-курс…</h3>
          <p className="text-sm text-muted-foreground mt-2">
            Подбираем слова по темам и уровню, строим уроки и рисуем обложку
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md sm:max-w-lg bg-card rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="flex items-center justify-center gap-2 pt-5 px-6 shrink-0">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-8 bg-primary" : i < step ? "w-4 bg-primary/40" : "w-4 bg-muted"
              }`}
            />
          ))}
        </div>

        <div className="px-6 pt-4 pb-2 flex-1 overflow-y-auto">
          <AnimatePresence mode="wait">
            {steps[step]}
          </AnimatePresence>
        </div>

        <div className="flex justify-between items-center px-6 py-4 border-t border-border/60 shrink-0">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => setStep(step - 1)} className="rounded-full" disabled={isFinishing}>
              Назад
            </Button>
          ) : (
            <div />
          )}
          {step < totalSteps - 1 ? (
            <Button
              onClick={() => setStep(step + 1)}
              disabled={!canGoNext}
              className="rounded-full gap-1"
            >
              Далее <ChevronRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              onClick={() => void handleMaterialContinue()}
              disabled={!canGoNext || isFinishing}
              className="rounded-full gap-1"
            >
              {isFinishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              {selectedMaterialMode === "own_material" ? "Загрузить материал" : "Подобрать курс"}
            </Button>
          )}
        </div>

      </motion.div>
    </div>
  );
}
