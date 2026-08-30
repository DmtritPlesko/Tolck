import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Plus, Loader2, Globe, ChevronDown, ChevronRight,
  MoreVertical, Edit, Trash2, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

interface Module {
  id: string;
  title: string;
  description: string | null;
  difficulty: string | null;
  is_public: boolean;
  course_id: string | null;
  cover_image_url: string | null;
  word_count: number;
  lesson_count: number;
}

interface Course {
  id: string;
  name: string;
  description: string | null;
  cover_color: string;
  modules: Module[];
  total_words: number;
}

interface TeacherCoursesListProps {
  userId: string | undefined;
}

interface FetchResult {
  courses: Course[];
  orphanModules: Module[];
}

async function fetchTeacherCourses(userId: string): Promise<FetchResult> {
  const [coursesResult, modulesResult] = await Promise.all([
    supabase.rpc("get_courses_with_stats", { _user_id: userId }),
    supabase.rpc("get_modules_with_stats", { _user_id: userId }),
  ]);

  if (coursesResult.error) throw coursesResult.error;
  if (modulesResult.error) throw modulesResult.error;

  const modulesData = (modulesResult.data || []) as any[];
  const modulesByCourse = new Map<string, Module[]>();
  const orphans: Module[] = [];

  for (const m of modulesData) {
    const mod: Module = {
      id: m.id,
      title: m.title,
      description: m.description,
      difficulty: m.difficulty,
      is_public: m.is_public,
      course_id: m.course_id,
      cover_image_url: m.cover_image_url,
      word_count: Number(m.word_count),
      lesson_count: Number(m.lesson_count),
    };
    if (mod.course_id) {
      const list = modulesByCourse.get(mod.course_id) || [];
      list.push(mod);
      modulesByCourse.set(mod.course_id, list);
    } else {
      orphans.push(mod);
    }
  }

  const coursesWithModules: Course[] = (coursesResult.data || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    cover_color: c.cover_color || "#6366f1",
    modules: modulesByCourse.get(c.id) || [],
    total_words: Number(c.total_words),
  }));

  return { courses: coursesWithModules, orphanModules: orphans };
}

export function TeacherCoursesList({ userId }: TeacherCoursesListProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["teacher-courses", userId],
    queryFn: () => fetchTeacherCourses(userId!),
    enabled: !!userId,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    retry: 2,
  });

  const courses = data?.courses ?? [];
  const orphanModules = data?.orphanModules ?? [];

  const [expandedCourses, setExpandedCourses] = useState<Set<string> | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ moduleId: string; title: string } | null>(null);

  const expanded = expandedCourses ?? new Set(courses.map(c => c.id));

  const toggleCourse = (courseId: string) => {
    const base = expandedCourses ?? new Set(courses.map(c => c.id));
    const next = new Set(base);
    if (next.has(courseId)) next.delete(courseId);
    else next.add(courseId);
    setExpandedCourses(next);
  };

  const deleteModule = async (moduleId: string) => {
    try {
      const { error } = await supabase.from("modules").delete().eq("id", moduleId);
      if (error) throw error;
      queryClient.setQueryData<FetchResult>(["teacher-courses", userId], (prev) => {
        if (!prev) return prev;
        return {
          courses: prev.courses.map(c => ({ ...c, modules: c.modules.filter(m => m.id !== moduleId) })),
          orphanModules: prev.orphanModules.filter(m => m.id !== moduleId),
        };
      });
      toast({ title: "Модуль удалён" });
    } catch (error) {
      console.error("Error deleting module:", error);
      toast({ title: "Ошибка", description: "Не удалось удалить модуль", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="bg-muted/50 rounded-2xl p-8 text-center">
        <h3 className="text-lg font-bold mb-2">Не удалось загрузить курсы</h3>
        <p className="text-muted-foreground mb-4">Проверьте соединение и попробуйте снова</p>
        <Button onClick={() => refetch()} disabled={isFetching} className="gap-2">
          <RefreshCw className={cn("w-4 h-4", isFetching && "animate-spin")} />
          Повторить
        </Button>
      </div>
    );
  }


  const totalModules = courses.reduce((s, c) => s + c.modules.length, 0) + orphanModules.length;

  const renderModule = (module: Module, index: number) => (
    <motion.div
      key={module.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      whileHover={{ scale: 1.02, y: -3 }}
      className="bg-card rounded-lg p-2.5 cursor-pointer hover:shadow-md transition-all relative group"
    >
      <div className="absolute top-2 right-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
            <Button variant="secondary" size="icon" className="h-8 w-8 bg-white/90 hover:bg-white shadow-sm">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => navigate(`/course/${module.id}`)}>
              <Edit className="w-4 h-4 mr-2" />
              Редактировать модуль
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive"
              onSelect={() => setDeleteConfirm({ moduleId: module.id, title: module.title })}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Удалить модуль
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div
        className="w-full aspect-square rounded-md mb-2 overflow-hidden"
        onClick={() => navigate(`/course/${module.id}`)}
      >
        {module.cover_image_url ? (
          <img
            src={module.cover_image_url}
            alt={module.title}
            className="w-full h-full object-cover object-center"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary/20 via-secondary/10 to-accent/20 flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-primary/50" />
          </div>
        )}
      </div>
      <div onClick={() => navigate(`/course/${module.id}`)}>
        <h4 className="font-semibold text-card-foreground text-sm mb-0.5 line-clamp-1">{module.title}</h4>
        {module.description && (
          <p className="text-xs text-muted-foreground line-clamp-1 mb-1">{module.description}</p>
        )}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{module.word_count} слов</span>
          <span>{module.lesson_count} уроков</span>
          <span className={cn(
            "px-1.5 py-0.5 rounded text-[10px] font-medium",
            module.difficulty === "A1" && "bg-green-100 text-green-700",
            module.difficulty === "A2" && "bg-lime-100 text-lime-700",
            module.difficulty === "B1" && "bg-yellow-100 text-yellow-700",
            module.difficulty === "B2" && "bg-orange-100 text-orange-700",
            module.difficulty === "C1" && "bg-red-100 text-red-700",
            module.difficulty === "C2" && "bg-purple-100 text-purple-700",
          )}>
            {module.difficulty || "A1"}
          </span>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <BookOpen className="w-6 h-6" />
          Мои модули ({totalModules})
        </h2>
        <Button
          onClick={() => navigate("/courses")}
          className="bg-primary text-white font-bold rounded-xl gap-2"
        >
          <Plus className="w-5 h-5" />
          Создать модуль
        </Button>
      </div>

      {totalModules === 0 ? (
        <div className="bg-muted/50 rounded-2xl p-8 text-center">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-bold mb-2">Пока нет модулей</h3>
          <p className="text-muted-foreground mb-4">
            Создайте первый модуль для своих учеников
          </p>
          <Button
            onClick={() => navigate("/courses")}
            className="bg-primary text-white font-bold rounded-xl gap-2"
          >
            <Plus className="w-5 h-5" />
            Создать модуль
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {courses.map((course) => (
            <div key={course.id} className="rounded-2xl overflow-hidden border">
              <div
                className="flex items-center gap-3 p-4 cursor-pointer"
                style={{ backgroundColor: course.cover_color + "40" }}
                onClick={() => toggleCourse(course.id)}
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: course.cover_color }}
                >
                  <Globe className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-foreground text-lg truncate">{course.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {course.modules.length} модулей · {course.total_words} слов
                  </p>
                </div>
                {expanded.has(course.id) ? (
                  <ChevronDown className="w-5 h-5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                )}
              </div>

              <AnimatePresence>
                {expanded.has(course.id) && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="bg-muted/30 p-4"
                  >
                    {course.modules.length === 0 ? (
                      <div className="text-center py-6">
                        <BookOpen className="w-10 h-10 text-muted-foreground/50 mx-auto mb-2" />
                        <p className="text-muted-foreground text-sm">В курсе пока нет модулей</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                        {course.modules.map((m, i) => renderModule(m, i))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}

          {orphanModules.length > 0 && (
            <div className="rounded-2xl overflow-hidden border">
              <div className="flex items-center gap-3 p-4 bg-muted/40">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-muted-foreground/30 shrink-0">
                  <BookOpen className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-foreground text-lg">Без курса</h3>
                  <p className="text-sm text-muted-foreground">{orphanModules.length} модулей</p>
                </div>
              </div>
              <div className="bg-muted/30 p-4">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {orphanModules.map((m, i) => renderModule(m, i))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить модуль?</AlertDialogTitle>
            <AlertDialogDescription>
              Модуль «{deleteConfirm?.title}» и все его слова, уроки и упражнения будут удалены безвозвратно.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteConfirm) {
                  deleteModule(deleteConfirm.moduleId);
                  setDeleteConfirm(null);
                }
              }}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
