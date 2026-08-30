import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, CheckCircle2, ChevronRight, Layers } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LessonPath } from "./LessonPath";

interface StudentModule {
  id: string;
  title: string;
  description: string | null;
  difficulty: string | null;
  cover_image_url: string | null;
  target_language: string;
  word_count?: number;
  lesson_count?: number;
  course_id: string | null;
}

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  order_index: number;
  word_count?: number;
  is_public?: boolean;
  public_token?: string | null;
}

interface Props {
  modules: StudentModule[];
  completedModuleIds: Set<string>;
  languageProfileId?: string | null;
}

function useGridCols() {
  const [cols, setCols] = useState<number>(() => {
    if (typeof window === "undefined") return 4;
    const w = window.innerWidth;
    if (w < 640) return 2;
    if (w < 1024) return 3;
    return 4;
  });
  useEffect(() => {
    const on = () => {
      const w = window.innerWidth;
      setCols(w < 640 ? 2 : w < 1024 ? 3 : 4);
    };
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return cols;
}

const difficultyBadge = (d: string | null | undefined) =>
  cn(
    "px-2 py-0.5 rounded-md text-[10px] font-bold border-0 shadow-sm",
    (d === "A1" || d === "A2" || !d) && "bg-green-500 text-white",
    d === "B1" && "bg-yellow-400 text-yellow-950",
    d === "B2" && "bg-orange-500 text-white",
    (d === "C1" || d === "C2") && "bg-red-500 text-white",
  );

function ModuleTile({
  module,
  onClick,
  completed,
  compact,
  active,
}: {
  module: StudentModule;
  onClick: () => void;
  completed: boolean;
  compact?: boolean;
  active?: boolean;
}) {
  return (
    <motion.div
      layout
      onClick={onClick}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={cn(
        "bg-card rounded-[18px] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:shadow-[0_12px_28px_-8px_hsl(var(--primary)/0.35)] hover:ring-2 hover:ring-primary/40 transition-shadow cursor-pointer relative group",
        active && "ring-2 ring-primary shadow-[0_12px_28px_-8px_hsl(var(--primary)/0.5)]",
      )}
    >
      <div className="relative aspect-square overflow-hidden rounded-[14px] mx-2 mt-2 ring-2 ring-white bg-gradient-to-br from-primary/10 to-accent/10 shadow-sm">
        {module.cover_image_url ? (
          <img
            src={module.cover_image_url}
            alt={module.title}
            className="w-full h-full object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-primary/40" />
          </div>
        )}
        {completed && (
          <div className="absolute top-2 left-2 bg-green-500 text-white rounded-full p-1 shadow-md ring-2 ring-white">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className={cn("p-3 relative", compact ? "pb-3" : "pb-8")}>
        <h4 className="font-semibold text-card-foreground text-base mb-2 line-clamp-2">
          {module.title}
        </h4>
        {!compact && (
          <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
              <span>{module.word_count || 0} слов</span>
              <span className="text-muted-foreground/40">·</span>
              <span>{module.lesson_count || 0} уроков</span>
            </div>
            <span className={difficultyBadge(module.difficulty)}>
              {module.difficulty || "A1"}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ExpandedPanel({
  module,
  onClose,
  languageProfileId,
}: {
  module: StudentModule;
  onClose: () => void;
  languageProfileId?: string | null;
}) {
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLessons = async () => {
    setLoading(true);
    try {
      const { data: lessonsData } = await supabase
        .from("lessons")
        .select("id, title, description, order_index, is_public, public_token")
        .eq("module_id", module.id)
        .order("order_index", { ascending: true });

      const lessonIds = (lessonsData || []).map((l) => l.id);
      const counts = new Map<string, number>();
      if (lessonIds.length > 0) {
        const { data: links } = await supabase
          .from("lesson_words")
          .select("lesson_id")
          .in("lesson_id", lessonIds);
        for (const row of links || []) {
          counts.set(row.lesson_id, (counts.get(row.lesson_id) || 0) + 1);
        }
      }

      setLessons(
        (lessonsData || []).map((l) => ({
          ...l,
          word_count: counts.get(l.id) || 0,
        })),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLessons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module.id]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96, y: -12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, y: -8 }}
      transition={{ type: "spring", stiffness: 260, damping: 28 }}
      className="col-span-full overflow-hidden origin-top"
    >
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 30, delay: 0.08 }}
        className="grid grid-cols-1 md:grid-cols-[minmax(140px,180px)_1fr] gap-4 items-start"
      >
        {/* Shrunk cover column — keeps white card background, fits content */}
        <motion.div
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 30, delay: 0.14 }}
          className="flex flex-col self-start bg-card rounded-[18px] p-3 shadow-[0_2px_10px_rgba(0,0,0,0.06)] w-full max-w-[180px] mx-auto md:mx-0 cursor-pointer"
          onClick={onClose}
        >
          <div className="relative aspect-square overflow-hidden rounded-[14px] ring-2 ring-white bg-gradient-to-br from-primary/10 to-accent/10 shadow-sm">
          {module.cover_image_url ? (
              <img
                src={module.cover_image_url}
                alt={module.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <BookOpen className="w-10 h-10 text-primary/40" />
              </div>
            )}
          </div>
          <h3 className="font-bold text-base sm:text-lg mt-3 line-clamp-2">
            {module.title}
          </h3>
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-1">
            <span>{module.word_count || 0} слов</span>
            <span className="text-muted-foreground/40">·</span>
            <span>{module.lesson_count || 0} уроков</span>
            <span className={cn(difficultyBadge(module.difficulty), "ml-auto")}>
              {module.difficulty || "A1"}
            </span>
          </div>
          <Button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/course/${module.id}`);
            }}
            className="mt-3 w-full rounded-full gap-2 bg-green-500 text-white hover:bg-green-600 shadow-md"
          >
            <Layers className="w-4 h-4" />
            Содержимое
            <ChevronRight className="w-4 h-4 ml-auto" />
          </Button>
        </motion.div>

        {/* Lesson path column */}
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 30, delay: 0.18 }}
          className="min-w-0"
        >
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">
              Загружаем уроки…
            </div>
          ) : lessons.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
              <BookOpen className="w-10 h-10 text-primary/40" />
              <p className="text-sm text-muted-foreground">
                В этом модуле пока нет уроков
              </p>
              <Button
                variant="outline"
                onClick={() => navigate(`/course/${module.id}`)}
              >
                Открыть модуль
              </Button>
            </div>
          ) : (
            <LessonPath
              lessons={lessons}
              courseId={module.id}
              courseTitle={module.title}
              targetLanguage={module.target_language}
              languageProfileId={languageProfileId}
              onStartLesson={(lessonId) =>
                navigate(`/course/${module.id}?lesson=${lessonId}`)
              }
              onEditLesson={() => {}}
              onDeleteLesson={() => {}}
              onReorderLessons={() => {}}
              onRefresh={fetchLessons}
            />
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

export function StudentModulesView({
  modules,
  completedModuleIds,
  languageProfileId,
}: Props) {
  const navigate = useNavigate();
  const cols = useGridCols();
  const storageKey = "student-expanded-module";
  const [expandedId, setExpandedIdState] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try { return window.localStorage.getItem(storageKey); } catch { return null; }
  });
  const setExpandedId = (id: string | null) => {
    setExpandedIdState(id);
    try {
      if (id) window.localStorage.setItem(storageKey, id);
      else window.localStorage.removeItem(storageKey);
    } catch { /* ignore */ }
  };

  // If the remembered module isn't in the current list, reset silently.
  useEffect(() => {
    if (expandedId && !modules.some((m) => m.id === expandedId)) {
      setExpandedIdState(null);
    }
  }, [expandedId, modules]);

  const expandedIdx = useMemo(
    () => (expandedId ? modules.findIndex((m) => m.id === expandedId) : -1),
    [expandedId, modules],
  );

  if (modules.length === 0) {
    return (
      <div className="col-span-full text-center py-10">
        <BookOpen className="w-12 h-12 text-white/40 mx-auto mb-3" />
        <p className="text-white/70">В этом курсе пока нет модулей</p>
      </div>
    );
  }

  const gridClass =
    "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4";

  // No expansion: normal grid.
  if (expandedIdx < 0) {
    return (
      <div className={gridClass}>
        {modules.map((m) => (
          <ModuleTile
            key={m.id}
            module={m}
            completed={completedModuleIds.has(m.id)}
            onClick={() => setExpandedId(m.id)}
          />
        ))}
      </div>
    );
  }

  // Modules strictly before the clicked module on the same row stay above.
  const rowStart = expandedIdx - (expandedIdx % cols);
  const leftPart = modules.slice(0, rowStart); // full rows above (unchanged)
  const sameRowLeft = modules.slice(rowStart, expandedIdx); // left neighbours in row
  const rest = modules.slice(expandedIdx + 1); // right neighbours + subsequent rows
  const expanded = modules[expandedIdx];

  return (
    <div className="flex flex-col gap-4">
      {leftPart.length > 0 && (
        <motion.div layout className={gridClass} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
          {leftPart.map((m) => (
            <ModuleTile
              key={m.id}
              module={m}
              completed={completedModuleIds.has(m.id)}
              onClick={() => setExpandedId(m.id)}
            />
          ))}
        </motion.div>
      )}

      {sameRowLeft.length > 0 && (
        <motion.div layout className={gridClass} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
          {sameRowLeft.map((m) => (
            <ModuleTile
              key={m.id}
              module={m}
              completed={completedModuleIds.has(m.id)}
              onClick={() => setExpandedId(m.id)}
            />
          ))}
        </motion.div>
      )}

      <AnimatePresence mode="popLayout">
        <ExpandedPanel
          key={expanded.id}
          module={expanded}
          onClose={() => setExpandedId(null)}
          languageProfileId={languageProfileId}
        />
      </AnimatePresence>

      {rest.length > 0 && (
        <motion.div layout className={gridClass} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
          {rest.map((m) => (
            <ModuleTile
              key={m.id}
              module={m}
              completed={completedModuleIds.has(m.id)}
              onClick={() => setExpandedId(m.id)}
            />
          ))}
        </motion.div>
      )}
    </div>
  );
}
