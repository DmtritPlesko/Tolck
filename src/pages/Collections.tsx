import { useEffect, useState, Suspense, lazy } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { BookMarked, Heart, Trophy, Loader2, Trash2, Pencil, Check } from "lucide-react";
import { getLanguageFlagUrl } from "@/lib/languageFlags";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { AchievementBadge } from "@/components/dashboard/AchievementBadge";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const FavoriteFacts = lazy(() =>
  import("@/components/dashboard/FavoriteFacts").then((m) => ({ default: m.FavoriteFacts }))
);

type TabKey = "dictionary" | "favorites" | "achievements";

interface WordRow {
  id: string;
  word: string;
  translation: string;
  transcription: string | null;
  added_at: string;
  target_language: string | null;
}

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  earned_at?: string;
}

const tabs: {
  key: TabKey;
  label: string;
  icon: typeof BookMarked;
}[] = [
  {
    key: "dictionary",
    label: "Словарь",
    icon: BookMarked,
  },
  {
    key: "favorites",
    label: "Избранное",
    icon: Heart,
  },
  {
    key: "achievements",
    label: "Награды",
    icon: Trophy,
  },
];

export default function Collections() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const { toast } = useToast();
  const [active, setActiveState] = useState<TabKey>("dictionary");

  const setActive = (key: TabKey) => {
    setActiveState(key);
    window.location.hash = key;
  };

  const [words, setWords] = useState<WordRow[]>([]);
  const [wordsLoading, setWordsLoading] = useState(true);

  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [achLoading, setAchLoading] = useState(true);
  const [favoritesCount, setFavoritesCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  useEffect(() => {
    const hash = location.hash.replace("#", "") as TabKey;
    if (tabs.some((t) => t.key === hash)) {
      setActiveState(hash);
    }
  }, [location.hash]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setWordsLoading(true);
      const { data: saved } = await supabase
        .from("user_dictionary")
        .select("word_id, added_at")
        .eq("user_id", user.id)
        .order("added_at", { ascending: false })
        .limit(1000);
      const ids = (saved || []).map((m) => m.word_id);
      if (ids.length === 0) {
        setWords([]);
        setWordsLoading(false);
        return;
      }
      const { data: ws } = await supabase
        .from("words")
        .select("id, word, translation, transcription, module_id")
        .in("id", ids);
      const moduleIds = Array.from(
        new Set((ws || []).map((w: any) => w.module_id).filter(Boolean))
      );
      let langMap = new Map<string, string | null>();
      if (moduleIds.length > 0) {
        const { data: mods } = await supabase
          .from("modules")
          .select("id, target_language")
          .in("id", moduleIds);
        langMap = new Map((mods || []).map((m: any) => [m.id, m.target_language]));
      }
      const addedMap = new Map((saved || []).map((m) => [m.word_id, m.added_at]));
      const merged = (ws || []).map((w: any) => ({
        id: w.id,
        word: w.word,
        translation: w.translation,
        transcription: w.transcription,
        added_at: addedMap.get(w.id) || "",
        target_language:
          w.module_id && langMap.get(w.module_id) && langMap.get(w.module_id) !== "unknown"
            ? langMap.get(w.module_id)!
            : null,
      })) as WordRow[];
      merged.sort((a, b) => (a.added_at < b.added_at ? 1 : -1));
      setWords(merged);
      setWordsLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setAchLoading(true);
      const { data: all } = await supabase
        .from("achievements")
        .select("*")
        .order("condition_value", { ascending: true });
      const { data: ua } = await supabase
        .from("user_achievements")
        .select("achievement_id, earned_at")
        .eq("user_id", user.id);
      const earned = new Set((ua || []).map((u) => u.achievement_id));
      const earnedMap = new Map((ua || []).map((u) => [u.achievement_id, u.earned_at]));
      setAchievements(
        (all || []).map((a) => ({
          id: a.id,
          name: a.name,
          description: a.description,
          icon: a.icon,
          earned: earned.has(a.id),
          earned_at: earnedMap.get(a.id),
        }))
      );
      setAchLoading(false);
    })();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { count, error } = await supabase
        .from("favorite_facts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id);
      if (error) {
        console.error("Error fetching favorites count:", error);
        return;
      }
      setFavoritesCount(count || 0);
    })();
  }, [user]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary">
        <Loader2 className="w-8 h-8 text-white animate-spin" />
      </div>
    );
  }

  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <div className="min-h-screen bg-primary overflow-hidden relative flex flex-col">
      <SEO
        title="Коллекции — ТОЛКЪ"
        description="Ваш словарь, избранные факты и награды в одном месте."
        path="/collections"
        noindex
      />

      {/* Header */}
      <header className="relative z-10 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-1 min-w-0">
          <img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-[51px] w-[51px] sm:h-[63px] sm:w-[63px] object-contain shrink-0" />
          <span className="text-2xl sm:text-3xl font-normal text-white font-some-time-later tracking-[0.05em]">
            ТОЛКЪ
          </span>
        </div>
      </header>

      <main className="relative z-10 px-3 sm:px-6 pt-2 sm:pt-4 flex-1 flex flex-col">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 sm:mb-6 px-1"
          >
            <h1 className="text-2xl sm:text-4xl font-black text-white mb-1">Коллекции</h1>
            <p className="text-white/80 text-sm sm:text-base">
              Всё, что вы собрали в одном месте
            </p>
          </motion.div>
        </div>

        {/* Tab buttons */}
        <div className="max-w-6xl mx-auto px-3 sm:px-8 mb-4 sm:mb-6">
          <div className="bg-primary rounded-2xl p-1.5 sm:p-2 border border-white/20">
            <div className="grid grid-cols-3 gap-1 sm:gap-2">
              {tabs.map((tab, i) => {
                const Icon = tab.icon;
                const isActive = active === tab.key;
                const count =
                  tab.key === "dictionary"
                    ? words.length
                    : tab.key === "favorites"
                    ? favoritesCount
                    : earnedCount;
                return (
                  <motion.button
                    key={tab.key}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setActive(tab.key)}
                    aria-pressed={isActive}
                    className={`flex items-center justify-center rounded-xl py-2.5 sm:py-3 px-1.5 sm:px-4 transition-all duration-300 gap-1 sm:gap-2 ${
                      isActive
                        ? "bg-white shadow-lg text-primary font-bold"
                        : "text-white/80 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="hidden sm:inline font-bold">{tab.label}</span>
                    <span
                      className={`px-1.5 sm:px-2 py-0.5 rounded-full text-xs font-bold ${
                        isActive ? "bg-primary/10 text-primary" : "bg-white/20 text-white"
                      }`}
                    >
                      {count}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* White panel */}
        <div className="bg-background rounded-t-[32px] px-3 sm:px-8 pt-6 sm:pt-8 pb-28 sm:pb-32 flex-1">
          <div className="max-w-6xl mx-auto">

            {/* Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {active === "dictionary" && (
                  <DictionarySection
                    words={words}
                    loading={wordsLoading}
                    onDelete={async (wordId) => {
                      if (!user) return;
                      const prev = words;
                      setWords((ws) => ws.filter((w) => w.id !== wordId));
                      const { error } = await supabase
                        .from("user_dictionary")
                        .delete()
                        .eq("user_id", user.id)
                        .eq("word_id", wordId);
                      if (error) {
                        setWords(prev);
                        toast({
                          title: "Не удалось удалить",
                          description: error.message,
                          variant: "destructive",
                        });
                      } else {
                        toast({ title: "Слово удалено из словаря" });
                      }
                    }}
                  />
                )}
                {active === "favorites" && user && (
                  <Suspense
                    fallback={
                      <div className="flex justify-center py-10">
                        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                      </div>
                    }
                  >
                    <FavoriteFacts userId={user.id} />
                    <EmptyFavoritesHint />
                  </Suspense>
                )}
                {active === "achievements" && (
                  <AchievementsSection
                    achievements={achievements}
                    loading={achLoading}
                    earnedCount={earnedCount}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}

function DictionarySection({
  words,
  loading,
  onDelete,
}: {
  words: WordRow[];
  loading: boolean;
  onDelete: (wordId: string) => void | Promise<void>;
}) {
  const [langFilter, setLangFilter] = useState<string | "all">("all");
  const [editing, setEditing] = useState(false);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (words.length === 0) {
    return (
      <div className="bg-card rounded-3xl p-8 sm:p-12 text-center shadow-sm">
        <div className="text-5xl mb-3">📭</div>
        <h3 className="text-lg sm:text-xl font-bold text-foreground mb-2">Словарь пока пуст</h3>
        <p className="text-muted-foreground">
          Изучайте слова в уроках — они автоматически попадут в ваш словарь.
        </p>
      </div>
    );
  }

  const languages = Array.from(
    new Set(words.map((w) => w.target_language).filter(Boolean) as string[])
  );
  const showFilter = languages.length > 1;
  const visibleWords =
    langFilter === "all" ? words : words.filter((w) => w.target_language === langFilter);

  return (
    <div className="bg-card rounded-3xl p-4 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
        <h3 className="text-lg sm:text-xl font-bold text-foreground">Изученные слова</h3>
        <div className="flex items-center gap-2">
          {showFilter && (
            <Select value={langFilter} onValueChange={(value) => setLangFilter(value)}>
              <SelectTrigger className="w-[160px] rounded-xl h-9 px-3 text-sm font-semibold bg-muted/60 hover:bg-muted text-foreground border border-border focus:ring-0 focus:ring-offset-0" aria-label="Фильтр по языку">
                <SelectValue placeholder="Все языки">
                  {langFilter === "all" ? (
                    "Все языки"
                  ) : (
                    <span className="flex items-center gap-2">
                      {getLanguageFlagUrl(langFilter) && (
                        <img
                          src={getLanguageFlagUrl(langFilter)!}
                          alt={langFilter}
                          className="w-5 h-5 rounded object-cover"
                        />
                      )}
                      <span>{langFilter.toUpperCase()}</span>
                    </span>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Все языки</SelectItem>
                {languages.map((lng) => {
                  const flagUrl = getLanguageFlagUrl(lng);
                  return (
                    <SelectItem key={lng} value={lng}>
                      <span className="flex items-center gap-2">
                        {flagUrl && (
                          <img
                            src={flagUrl}
                            alt={lng}
                            className="w-5 h-5 rounded object-cover"
                          />
                        )}
                        <span>{lng.toUpperCase()}</span>
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
          <span className="text-sm font-semibold text-muted-foreground">{visibleWords.length}</span>
          <Button
            variant={editing ? "default" : "outline"}
            size="sm"
            onClick={() => setEditing((e) => !e)}
            className="rounded-xl gap-1.5"
          >
            {editing ? (
              <>
                <Check className="w-4 h-4" />
                Готово
              </>
            ) : (
              <>
                <Pencil className="w-4 h-4" />
                Редактировать
              </>
            )}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
        {visibleWords.map((w, i) => (
          <motion.div
            key={w.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.01, 0.4) }}
            className="flex items-start gap-3 bg-muted/40 hover:bg-muted/70 rounded-2xl p-3 transition-colors"
          >
            <div className="flex-1 min-w-0">
              <p className="font-bold text-foreground break-words">
                {w.word} <span className="text-muted-foreground font-normal">—</span>{" "}
                <span className="font-normal text-foreground">{w.translation}</span>
              </p>
              {w.transcription && (
                <p className="text-sm text-muted-foreground break-words mt-0.5">
                  [{w.transcription}]
                </p>
              )}
            </div>
              {editing && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      aria-label={`Удалить слово ${w.word}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Удалить слово из словаря?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Слово «{w.word} — {w.translation}» будет удалено из вашего личного
                        словаря. Это действие нельзя отменить.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Отмена</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDelete(w.id)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Удалить
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </motion.div>
          ))}
      </div>
    </div>
  );
}

function EmptyFavoritesHint() {
  return null;
}

function AchievementsSection({
  achievements,
  loading,
  earnedCount,
}: {
  achievements: Achievement[];
  loading: boolean;
  earnedCount: number;
}) {
  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (achievements.length === 0) {
    return (
      <div className="bg-card rounded-3xl p-8 text-center shadow-sm">
        <div className="text-5xl mb-3">🏆</div>
        <p className="text-muted-foreground">Награды появятся по мере прохождения курсов.</p>
      </div>
    );
  }
  return (
    <div className="bg-card rounded-3xl p-4 sm:p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg sm:text-xl font-bold text-foreground">Достижения</h3>
        <span className="text-sm font-semibold text-muted-foreground">
          {earnedCount} / {achievements.length}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {achievements.map((a, i) => (
          <AchievementBadge key={a.id} {...a} delay={i * 0.03} />
        ))}
      </div>
    </div>
  );
}
