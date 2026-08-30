import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Globe, Sparkles, Loader2, 
  BookOpen, Languages, Heart, UtensilsCrossed,
  PartyPopper, MapPin, Landmark, Music, Bookmark, BookmarkCheck, Lock
} from "lucide-react";
import chestAsset from "@/assets/treasure-chest.png.asset.json";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { getLanguageDisplayName, resolveLanguageLabel } from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";

export interface CulturalFact {
  type: "food" | "holiday" | "geography" | "traditions" | "history" | "music" | "linguistic";
  fact: string;
  languageName: string;
  languageCode: string;
  emoji?: string;
  source?: string;
}

export const getFactEmoji = (type: string): string => {
  const map: Record<string, string> = {
    food: "🍜", holiday: "🎉", geography: "🗺️",
    traditions: "🎎", history: "📜", music: "🎵", linguistic: "📚",
  };
  return map[type] || "🌍";
};

interface CachedFact {
  fact: CulturalFact;
  date: string; // YYYY-MM-DD format
  profileIds: string[]; // To invalidate cache if profiles change
}

interface LanguageProfileData {
  id: string;
  language_name: string;
  language_code: string;
  language_family: string | null;
  cultural_context: Record<string, unknown> | null;
  cultural_notes: string | null;
  morphological_type: string | null;
  word_order: string | null;
  writing_system: string | null;
}

interface CulturalFactCardProps {
  userId: string;
  onFactLoaded?: (fact: CulturalFact) => void;
  /** Daily goal completed — unlocks the chest and reveals the fact */
  goalCompleted?: boolean;
}


// Enhanced fact types with icons and colors
const factTypeConfig: Record<CulturalFact["type"], { 
  icon: React.ReactNode; 
  labelKey: string; 
  gradient: string;
  emoji: string;
}> = {
  food: { icon: <UtensilsCrossed className="w-4 h-4" />, labelKey: "factFood", gradient: "from-orange-400 to-red-400", emoji: "🍜" },
  holiday: { icon: <PartyPopper className="w-4 h-4" />, labelKey: "factHoliday", gradient: "from-pink-400 to-purple-400", emoji: "🎉" },
  geography: { icon: <MapPin className="w-4 h-4" />, labelKey: "factGeography", gradient: "from-green-400 to-teal-400", emoji: "🗺️" },
  traditions: { icon: <Landmark className="w-4 h-4" />, labelKey: "factTraditions", gradient: "from-amber-400 to-yellow-400", emoji: "🎎" },
  history: { icon: <Globe className="w-4 h-4" />, labelKey: "factHistory", gradient: "from-indigo-400 to-blue-400", emoji: "📜" },
  music: { icon: <Music className="w-4 h-4" />, labelKey: "factMusic", gradient: "from-fuchsia-400 to-rose-400", emoji: "🎵" },
  linguistic: { icon: <Languages className="w-4 h-4" />, labelKey: "factLinguistic", gradient: "from-cyan-400 to-blue-400", emoji: "📚" },
};

const CACHE_KEY = "cultural_fact_cache";
export const FACT_UNLOCK_KEY = "cultural_fact_unlocked_date";

const getTodayDate = (): string => {
  return new Date().toISOString().split("T")[0];
};

export const isFactUnlockedToday = (): boolean => {
  try {
    return localStorage.getItem(FACT_UNLOCK_KEY) === getTodayDate();
  } catch {
    return false;
  }
};


const getCachedFact = (profileIds: string[]): CulturalFact | null => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    
    const parsed: CachedFact = JSON.parse(cached);
    const today = getTodayDate();
    
    // Check if cache is from today
    if (parsed.date !== today) return null;
    
    // Check if profiles haven't changed (same set of profile IDs)
    const cachedProfileIds = [...parsed.profileIds].sort();
    const currentProfileIds = [...profileIds].sort();
    
    if (cachedProfileIds.length !== currentProfileIds.length) return null;
    if (!cachedProfileIds.every((id, idx) => id === currentProfileIds[idx])) return null;
    
    return parsed.fact;
  } catch {
    return null;
  }
};

const setCachedFact = (fact: CulturalFact, profileIds: string[]): void => {
  try {
    const cacheData: CachedFact = {
      fact,
      date: getTodayDate(),
      profileIds,
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
  } catch (err) {
    console.warn("Failed to cache cultural fact:", err);
  }
};

export function CulturalFactCard({ userId, onFactLoaded, goalCompleted = false }: CulturalFactCardProps) {
  const [fact, setFact] = useState<CulturalFact | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [languageProfiles, setLanguageProfiles] = useState<LanguageProfileData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [unlocked, setUnlocked] = useState(() => isFactUnlockedToday());
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Unlock the chest as soon as the daily goal is completed
  useEffect(() => {
    if (!goalCompleted || unlocked) return;
    setIsUnlocking(true);
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(FACT_UNLOCK_KEY, getTodayDate());
      } catch { /* ignore */ }
      setUnlocked(true);
      setIsUnlocking(false);
    }, 1100);
    return () => clearTimeout(timer);
  }, [goalCompleted, unlocked]);


  // Fetch language profiles - either from user's courses OR created by user
  const fetchLanguageProfiles = useCallback(async () => {
    try {
      // Strategy 1: Get profiles from user's courses
      const { data: courses, error: coursesError } = await supabase
        .from("courses")
        .select("language_profile_id")
        .eq("owner_id", userId)
        .not("language_profile_id", "is", null);

      if (coursesError) throw coursesError;

      const profileIdsFromCourses = courses 
        ? [...new Set(courses.map(c => c.language_profile_id).filter(Boolean))]
        : [];

      // Strategy 2: Get profiles created by this user directly
      const { data: userProfiles, error: userProfilesError } = await supabase
        .from("language_profiles")
        .select("id, language_name, language_code, language_family, cultural_context, cultural_notes, morphological_type, word_order, writing_system")
        .eq("created_by", userId)
        .eq("is_confirmed", true);

      if (userProfilesError) throw userProfilesError;

      // Strategy 3: If no user-specific profiles, get any confirmed profiles for variety
      let profiles: LanguageProfileData[] = [];

      if (profileIdsFromCourses.length > 0) {
        // Fetch profiles linked to courses
        const { data: courseProfiles, error: profilesError } = await supabase
          .from("language_profiles")
          .select("id, language_name, language_code, language_family, cultural_context, cultural_notes, morphological_type, word_order, writing_system")
          .in("id", profileIdsFromCourses);

        if (profilesError) throw profilesError;
        profiles = (courseProfiles || []) as LanguageProfileData[];
      }

      // Merge with user-created profiles
      if (userProfiles && userProfiles.length > 0) {
        const existingIds = new Set(profiles.map(p => p.id));
        const newProfiles = (userProfiles as LanguageProfileData[]).filter(p => !existingIds.has(p.id));
        profiles = [...profiles, ...newProfiles];
      }

      // If still no profiles, get any available confirmed profiles for demo/exploration
      if (profiles.length === 0) {
        const { data: anyProfiles, error: anyError } = await supabase
          .from("language_profiles")
          .select("id, language_name, language_code, language_family, cultural_context, cultural_notes, morphological_type, word_order, writing_system")
          .eq("is_confirmed", true)
          .limit(5);

        if (!anyError && anyProfiles) {
          profiles = anyProfiles as LanguageProfileData[];
        }
      }

      setLanguageProfiles(profiles);
      return profiles;
    } catch (err) {
      console.error("Error fetching language profiles:", err);
      setError("Не удалось загрузить языковые профили");
      return [];
    }
  }, [userId]);

  // Generate a cultural fact using AI
  const generateFact = useCallback(async (profiles: LanguageProfileData[], forceRefresh = false) => {
    if (profiles.length === 0) {
      setFact(null);
      setIsLoading(false);
      return;
    }

    const profileIds = profiles.map(p => p.id);

    // Check cache first (unless forcing refresh)
    if (!forceRefresh) {
      const cachedFact = getCachedFact(profileIds);
      if (cachedFact) {
        setFact(cachedFact);
        onFactLoaded?.(cachedFact);
        return;
      }
    }

    // Pick a random profile
    const randomProfile = profiles[Math.floor(Math.random() * profiles.length)];
    
    try {
      const { data, error: aiError } = await supabase.functions.invoke("generate-cultural-fact", {
        body: {
          languageName: randomProfile.language_name,
          languageCode: randomProfile.language_code,
          languageFamily: randomProfile.language_family,
          culturalContext: randomProfile.cultural_context,
          culturalNotes: randomProfile.cultural_notes,
          morphologicalType: randomProfile.morphological_type,
          wordOrder: randomProfile.word_order,
          writingSystem: randomProfile.writing_system,
        },
      });

      if (aiError) throw aiError;

      if (data?.fact) {
        const factType = data.type || "traditions";
        const newFact: CulturalFact = {
          type: factType,
          fact: data.fact,
          languageName: resolveLanguageLabel(randomProfile.language_code, randomProfile.language_name, "ru"),
          languageCode: randomProfile.language_code,
          emoji: getFactEmoji(factType),
          source: data.source,
        };
        setFact(newFact);
        setCachedFact(newFact, profileIds);
        onFactLoaded?.(newFact);
      } else {
        // AI returned nothing usable — always show something
        const fallbackFact = generateFallbackFact(randomProfile);
        setFact(fallbackFact);
        setCachedFact(fallbackFact, profileIds);
        onFactLoaded?.(fallbackFact);
      }
    } catch (err) {
      console.error("Error generating fact:", err);
      // Fallback to a static fact based on profile data
      const fallbackFact = generateFallbackFact(randomProfile);
      setFact(fallbackFact);
      setCachedFact(fallbackFact, profileIds);
      onFactLoaded?.(fallbackFact);
    }
  }, []);

  // Generate a fallback fact from profile data
  const generateFallbackFact = (profile: LanguageProfileData): CulturalFact => {
    const ruName = resolveLanguageLabel(profile.language_code, profile.language_name, "ru");
    const facts: CulturalFact[] = [];

    // Linguistic facts
    if (profile.morphological_type) {
      facts.push({
        type: "linguistic",
        fact: `${ruName} относится к ${profile.morphological_type} языкам — это влияет на то, как строятся слова и предложения.`,
        languageName: ruName,
        languageCode: profile.language_code,
      });
    }

    if (profile.word_order) {
      facts.push({
        type: "linguistic",
        fact: `В ${ruName} базовый порядок слов — ${profile.word_order}. Это определяет ритм и структуру речи.`,
        languageName: ruName,
        languageCode: profile.language_code,
      });
    }

    if (profile.writing_system) {
      facts.push({
        type: "traditions",
        fact: `${ruName} использует ${profile.writing_system} — каждая система письма несёт в себе культурную историю народа.`,
        languageName: ruName,
        languageCode: profile.language_code,
      });
    }

    if (profile.language_family) {
      facts.push({
        type: "history",
        fact: `${ruName} входит в ${profile.language_family} языковую семью. Изучая его, вы прикасаетесь к древней языковой традиции.`,
        languageName: ruName,
        languageCode: profile.language_code,
      });
    }

    // Cultural context facts
    if (profile.cultural_notes) {
      facts.push({
        type: "traditions",
        fact: profile.cultural_notes,
        languageName: ruName,
        languageCode: profile.language_code,
      });
    }

    // Default fact
    if (facts.length === 0) {
      facts.push({
        type: "traditions",
        fact: `Изучая ${ruName}, вы открываете дверь в богатую культуру и традиции народа. Каждое новое слово — это шаг к пониманию.`,
        languageName: ruName,
        languageCode: profile.language_code,
      });
    }

    return facts[Math.floor(Math.random() * facts.length)];
  };

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setError(null);
      const profiles = await fetchLanguageProfiles();
      await generateFact(profiles);
      setIsLoading(false);
    };
    loadData();
  }, [fetchLanguageProfiles, generateFact]);

  // Safety net: chest opened but no fact yet — load it now
  const retriedRef = useRef(false);
  useEffect(() => {
    if (!unlocked || isLoading || fact || retriedRef.current) return;
    retriedRef.current = true;
    (async () => {
      setIsLoading(true);
      const profiles = languageProfiles.length > 0 ? languageProfiles : await fetchLanguageProfiles();
      await generateFact(profiles, true);
      setIsLoading(false);
    })();
  }, [unlocked, isLoading, fact, languageProfiles, fetchLanguageProfiles, generateFact]);




  // Check if current fact is saved
  useEffect(() => {
    const checkIfSaved = async () => {
      if (!fact || !userId) return;
      
      const { data } = await supabase
        .from("favorite_facts")
        .select("id")
        .eq("user_id", userId)
        .eq("fact_content", fact.fact)
        .maybeSingle();
      
      setIsSaved(!!data);
    };
    
    checkIfSaved();
  }, [fact, userId]);

  // Save fact to favorites
  const handleSave = async () => {
    if (!fact || isSaving) return;
    
    setIsSaving(true);
    try {
      if (isSaved) {
        // Remove from favorites
        const { error } = await supabase
          .from("favorite_facts")
          .delete()
          .eq("user_id", userId)
          .eq("fact_content", fact.fact);
        
        if (error) throw error;
        setIsSaved(false);
        toast.success(t("factRemoved"));
      } else {
        // Add to favorites
        const { error } = await supabase
          .from("favorite_facts")
          .insert({
            user_id: userId,
            fact_type: fact.type,
            fact_content: fact.fact,
            language_name: fact.languageName,
            language_code: fact.languageCode,
          });
        
        if (error) throw error;
        setIsSaved(true);
        toast.success(t("factAdded"));
      }
    } catch (err) {
      console.error("Error saving fact:", err);
      toast.error(t("factSaveError"));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-gradient-to-br from-secondary via-secondary to-accent/30 rounded-3xl p-6 shadow-xl"
      >
        <div className="flex items-center justify-center py-4">
          <Loader2 className="w-6 h-6 animate-spin text-foreground/60" />
        </div>
      </motion.div>
    );
  }

  // Locked state — chest until the daily goal is completed
  if (!unlocked) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative overflow-hidden rounded-3xl p-6 text-center bg-transparent"
      >
        <AnimatePresence>
          {isUnlocking ? (
            <motion.div
              key="unlocking"
              initial={{ opacity: 1, scale: 1 }}
              animate={{ opacity: 0, scale: 1.4, rotate: [0, -6, 6, 0] }}
              transition={{ duration: 1 }}
              className="flex flex-col items-center"
            >
              <img src={chestAsset.url} alt="" className="w-64 h-64 object-contain" />
              <p className="mt-2 text-sm font-bold text-foreground/80">Сундук открывается…</p>
            </motion.div>
          ) : (
            <motion.div key="locked" className="flex flex-col items-center">
              <motion.img
                src={chestAsset.url}
                alt={t("culturalFacts")}
                className="w-64 h-64 object-contain drop-shadow-lg"
                animate={{
                  x: [0, -3, 3, -3, 3, 0],
                  y: [0, -2, 0, -2, 0],
                  rotate: [0, -3, 3, -3, 3, 0],
                  scale: [1, 1.02, 1, 1.02, 1],
                }}
                transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 1.52, ease: "linear" }}
              />
              <div className="flex items-center justify-center gap-2 mt-3">
                <Lock className="w-4 h-4 text-foreground/70" />
                <h3 className="text-base font-extrabold text-foreground">Факт дня заперт</h3>
              </div>
              <p className="text-sm text-foreground/70 mt-1 max-w-xs">
                Выполни цель дня — и сундук откроется, а факт останется здесь до конца дня.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }


  // No language profiles - show motivation to create courses
  if (!fact || languageProfiles.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.6 }}
        className="bg-gradient-to-br from-secondary via-secondary to-accent/30 rounded-3xl p-6 text-center shadow-xl"
      >
        <div className="flex items-center justify-center gap-2 mb-3">
          <Globe className="w-5 h-5 text-primary" />
          <p className="text-foreground font-bold text-lg">
            {t("culturalFacts")}
          </p>
        </div>
        <p className="text-foreground/80 text-sm">
          {t("createCourseForFacts")}
        </p>
        <Button 
          variant="outline" 
          size="sm" 
          className="mt-4"
          onClick={() => window.location.href = "/courses"}
        >
          <BookOpen className="w-4 h-4 mr-2" />
          {t("createCourse")}
        </Button>
      </motion.div>
    );
  }

  const typeConfig = factTypeConfig[fact.type] || factTypeConfig.traditions;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.6 }}
      className="relative overflow-hidden rounded-3xl shadow-xl"
    >
      {/* Gradient background based on fact type */}
      <div className={`absolute inset-0 bg-gradient-to-br ${typeConfig.gradient} opacity-20`} />
      <div className="absolute inset-0 bg-gradient-to-br from-white/80 via-white/60 to-transparent dark:from-gray-900/80 dark:via-gray-900/60" />
      
      {/* Decorative elements */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary/10 to-transparent rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-accent/10 to-transparent rounded-full translate-y-1/2 -translate-x-1/2" />
      
      {/* Floating emoji */}
      <motion.div 
        className="absolute top-4 right-4 text-4xl opacity-30"
        animate={{ y: [0, -5, 0], rotate: [0, 5, -5, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        {typeConfig.emoji}
      </motion.div>
      
      <div className="relative p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl bg-gradient-to-br ${typeConfig.gradient} text-white shadow-lg`}>
              {typeConfig.icon}
            </div>
            <div>
              <Badge 
                className={`bg-gradient-to-r ${typeConfig.gradient} text-white border-0 text-xs font-medium shadow-sm`}
              >
                {t(typeConfig.labelKey as any)}
              </Badge>
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-bold text-foreground/80">
            {t("didYouKnow")}
          </h3>
        </div>

        {/* Fact content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={fact.fact}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl p-4 shadow-inner"
          >
            <p className="text-foreground text-sm leading-relaxed font-medium">
              {fact.fact}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 pt-3">
          <div className="flex items-center gap-2 bg-white/50 dark:bg-gray-800/50 rounded-full px-3 py-1.5 shadow-sm">
            <Languages className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-foreground/80">
              {getLanguageDisplayName(fact.languageCode, getPlatformLanguage()) || fact.languageName}
            </span>
          </div>
          
          {/* Save button */}
          <motion.button
            onClick={handleSave}
            disabled={isSaving}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              isSaved 
                ? "bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400" 
                : "bg-white/50 text-foreground/60 hover:bg-white/80 dark:bg-gray-800/50 dark:hover:bg-gray-800/80"
            }`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isSaved ? (
              <BookmarkCheck className="w-3.5 h-3.5" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" />
            )}
            <span>{isSaved ? t("inFavorites") : t("saveFact")}</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}