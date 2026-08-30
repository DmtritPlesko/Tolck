import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { 
  BookOpen, Play, Edit2, Trash2, GripVertical, 
  CheckCircle2, Lock, Star, Save, X, ChevronUp, ChevronDown, Settings,
  Gamepad2, Zap, Grid2X2, Plus, Sparkles, FlaskConical
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { LessonEditor } from "./LessonEditor";
import { LessonLab } from "./LessonLab";
import { LessonLabPlayer } from "./LessonLabPlayer";
import { LessonShareButton } from "./LessonShareButton";
import { ErrorBoundary } from "@/components/ErrorBoundary";

interface LessonActivity {
  id: string;
  activity_type: string;
  title: string | null;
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

interface LessonProgress {
  lesson_id: string;
  score: number | null;
  completed_at: string | null;
}

export interface LessonPathProps {
  lessons: Lesson[];
  courseId: string;  // This is now module_id
  courseTitle: string;
  targetLanguage?: string;
  languageProfileId?: string | null;
  onStartLesson: (lessonId: string) => void;
  onEditLesson: (lessonId: string, title: string, description: string) => void;
  onDeleteLesson: (lessonId: string) => void;
  onReorderLessons: (lessons: Lesson[]) => void;
  onAddLesson?: () => void;
  onRefresh?: () => void;
  onLessonWordCountChange?: (lessonId: string, newCount: number) => void;
}

const lessonColors = [
  { bg: "bg-primary", shadow: "shadow-primary/30", icon: BookOpen },
  { bg: "bg-secondary", shadow: "shadow-secondary/30", icon: BookOpen },
  { bg: "bg-accent", shadow: "shadow-accent/30", icon: Star },
  { bg: "bg-green", shadow: "shadow-green/30", icon: BookOpen },
  { bg: "bg-primary", shadow: "shadow-primary/30", icon: BookOpen },
];

export function LessonPath({
  lessons,
  courseId,
  courseTitle,
  targetLanguage,
  languageProfileId,
  onStartLesson,
  onEditLesson,
  onDeleteLesson,
  onReorderLessons,
  onAddLesson,
  onRefresh,
  onLessonWordCountChange,
}: LessonPathProps) {
  const { user } = useAuth();
  const [isTeacher, setIsTeacher] = useState<boolean | null>(null);
  const [progressMap, setProgressMap] = useState<Map<string, LessonProgress>>(new Map());
  const [activitiesMap, setActivitiesMap] = useState<Map<string, LessonActivity[]>>(new Map());
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editingLessonTitle, setEditingLessonTitle] = useState<string>("");
  const [labLessonId, setLabLessonId] = useState<string | null>(null);
  const [labLessonTitle, setLabLessonTitle] = useState<string>("");
  const [playingLabLessonId, setPlayingLabLessonId] = useState<string | null>(null);
  const [playingLabLessonTitle, setPlayingLabLessonTitle] = useState<string>("");
  const [deletingLessonId, setDeletingLessonId] = useState<string | null>(null);
  const [deletingLessonTitle, setDeletingLessonTitle] = useState<string>("");
  const [viewMode, setViewMode] = useState<"student" | "settings">("settings");
  const [lockedTooltipId, setLockedTooltipId] = useState<string | null>(null);
  const [justUnlockedId, setJustUnlockedId] = useState<string | null>(null);
  const [prevCurrentId, setPrevCurrentId] = useState<string | null>(null);
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [playerPortalContainer, setPlayerPortalContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPlayerPortalContainer(document.body);
  }, []);

  // Load role locally: the global user store is not initialized on the course editor route.
  useEffect(() => {
    if (!user) {
      setIsTeacher(false);
      setViewMode("student");
      return;
    }

    let cancelled = false;
    setIsTeacher(null);

    const fetchRole = async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);

      if (cancelled) return;
      const hasTeacherRole = (data || []).some((row) => row.role === "teacher");
      setIsTeacher(hasTeacherRole);
      setViewMode(hasTeacherRole ? "settings" : "student");
    };

    fetchRole();
    return () => { cancelled = true; };
  }, [user]);

  // Detect when "current" lesson advances to a new one and trigger unlock animation.
  // Wait until progress has actually loaded — otherwise we'd falsely mark the first
  // uncompleted lesson from an empty progress map as "just unlocked" when real
  // progress arrives and shifts the current pointer forward.
  useEffect(() => {
    if (!progressLoaded || lessons.length === 0) return;

    let currentId: string | null = null;
    for (const lesson of lessons) {
      const completed = !!progressMap.get(lesson.id)?.completed_at;
      if (!completed) { currentId = lesson.id; break; }
    }

    // First real snapshot after progress loaded — seed prevCurrentId, no animation.
    if (prevCurrentId === null) {
      if (currentId) setPrevCurrentId(currentId);
      return;
    }

    if (currentId && currentId !== prevCurrentId) {
      setJustUnlockedId(currentId);
      setPrevCurrentId(currentId);
      const targetId = currentId;
      const t = setTimeout(
        () => setJustUnlockedId((v) => (v === targetId ? null : v)),
        1800
      );
      return () => clearTimeout(t);
    }
  }, [progressMap, lessons, progressLoaded, prevCurrentId]);


  // Realtime: refetch progress when this user's lesson_progress changes
  useEffect(() => {
    if (!user || lessons.length === 0) return;
    const channel = supabase
      .channel(`lesson-progress-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lesson_progress', filter: `user_id=eq.${user.id}` },
        () => { fetchProgress(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, lessons]);

  // Fetch activities for all lessons
  useEffect(() => {
    if (lessons.length > 0) {
      fetchActivities();
    }
  }, [lessons]);

  const confirmDeleteLesson = (lesson: Lesson) => {
    setDeletingLessonId(lesson.id);
    setDeletingLessonTitle(lesson.title);
  };

  const handleConfirmDelete = () => {
    if (deletingLessonId) {
      onDeleteLesson(deletingLessonId);
      setDeletingLessonId(null);
      setDeletingLessonTitle("");
    }
  };

  const fetchActivities = async () => {
    const lessonIds = lessons.map((l) => l.id);
    const { data } = await supabase
      .from("lesson_activities")
      .select("id, lesson_id, activity_type, title")
      .in("lesson_id", lessonIds);

    if (data) {
      const map = new Map<string, LessonActivity[]>();
      for (const activity of data) {
        const existing = map.get(activity.lesson_id) || [];
        existing.push({
          id: activity.id,
          activity_type: activity.activity_type,
          title: activity.title
        });
        map.set(activity.lesson_id, existing);
      }
      setActivitiesMap(map);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'blaster': return Zap;
      case 'match_pairs': return Grid2X2;
      default: return Gamepad2;
    }
  };

  const getActivityLabel = (type: string) => {
    switch (type) {
      case 'blaster': return 'Бластер';
      case 'match_pairs': return 'Найди пару';
      default: return type;
    }
  };

  useEffect(() => {
    if (user && lessons.length > 0) {
      fetchProgress();
    }
  }, [user, lessons]);

  const fetchProgress = async () => {
    if (!user) return;

    const lessonIds = lessons.map((l) => l.id);
    const { data } = await supabase
      .from("lesson_progress")
      .select("lesson_id, score, completed_at")
      .eq("user_id", user.id)
      .in("lesson_id", lessonIds);

    if (data) {
      const map = new Map<string, LessonProgress>();
      for (const p of data) {
        map.set(p.lesson_id, p);
      }
      setProgressMap(map);
    }
    setProgressLoaded(true);
  };


  const getStarsForScore = (score: number | null): number => {
    if (!score) return 0;
    if (score >= 90) return 3;
    if (score >= 66) return 2;
    if (score >= 33) return 1;
    return 0;
  };
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isReordering, setIsReordering] = useState(false);
  const [reorderList, setReorderList] = useState<Lesson[]>(lessons);

  const startEditing = (lesson: Lesson) => {
    setEditingLesson(lesson);
    setEditTitle(lesson.title);
    setEditDescription(lesson.description || "");
  };

  const saveEdit = () => {
    if (editingLesson && editTitle.trim()) {
      onEditLesson(editingLesson.id, editTitle.trim(), editDescription.trim());
      setEditingLesson(null);
    }
  };

  const startReordering = () => {
    setReorderList([...lessons]);
    setIsReordering(true);
  };

  const saveReorder = () => {
    const updatedLessons = reorderList.map((lesson, index) => ({
      ...lesson,
      order_index: index,
    }));
    onReorderLessons(updatedLessons);
    setIsReordering(false);
  };

  const moveLesson = (index: number, direction: 'up' | 'down') => {
    const newList = [...reorderList];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= newList.length) return;
    [newList[index], newList[newIndex]] = [newList[newIndex], newList[index]];
    setReorderList(newList);
  };

  if (isReordering) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">Изменить порядок уроков</h3>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsReordering(false)}>
              <X className="w-4 h-4 mr-1" />
              Отмена
            </Button>
            <Button size="sm" onClick={saveReorder} className="bg-green text-white">
              <Save className="w-4 h-4 mr-1" />
              Сохранить
            </Button>
          </div>
        </div>
        
        <div className="space-y-2">
          {reorderList.map((lesson, index) => (
            <motion.div
              key={lesson.id}
              layout
              className="flex items-center gap-3 bg-muted/50 rounded-xl p-4"
            >
              <div className="flex flex-col gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => moveLesson(index, 'up')}
                  disabled={index === 0}
                >
                  <ChevronUp className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => moveLesson(index, 'down')}
                  disabled={index === reorderList.length - 1}
                >
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </div>
              <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-sm font-bold">
                {index + 1}
              </div>
              <div className="flex-1">
                <h3 className="font-bold">{lesson.title}</h3>
                <p className="text-xs text-muted-foreground">{lesson.word_count || 0} слов</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  if (isTeacher === null) {
    return (
      <div className="py-10 text-center text-sm text-muted-foreground">
        Загрузка структуры курса...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-sm">
            {lessons.length} {lessons.length === 1 ? 'урок' : lessons.length < 5 ? 'урока' : 'уроков'}
          </Badge>
        </div>
        {isTeacher && (
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9" title="Настройки">
                  <Settings className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 bg-popover z-50">
                {onAddLesson && (
                  <DropdownMenuItem onClick={onAddLesson}>
                    <Plus className="w-4 h-4 mr-2" />
                    Добавить урок
                  </DropdownMenuItem>
                )}
                {lessons.length > 1 && (
                  <DropdownMenuItem onClick={startReordering}>
                    <GripVertical className="w-4 h-4 mr-2" />
                    Изменить порядок
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setViewMode(viewMode === "settings" ? "student" : "settings")}>
                  <BookOpen className="w-4 h-4 mr-2" />
                  {viewMode === "settings" ? "Вид ученика" : "Вид для редактирования"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {viewMode === "student" ? (
        <StudentPathView
          lessons={lessons}
          progressMap={progressMap}
          onStart={(id) => {
            const l = lessons.find((x) => x.id === id);
            if (!l) return;
            setPlayingLabLessonId(l.id);
            setPlayingLabLessonTitle(l.title);
          }}
          onLockedTap={(id) => {
            setLockedTooltipId(id);
            setTimeout(() => setLockedTooltipId((curr) => (curr === id ? null : curr)), 2000);
          }}
          lockedTooltipId={lockedTooltipId}
          justUnlockedId={justUnlockedId}
          activeLessonId={playingLabLessonId}
        />
      ) : (
      <>
      {/* Lesson cards — vertical on mobile, zigzag on desktop */}
      <div className="relative py-4 sm:py-8">
        {/* Path connector line — center on desktop, left on mobile */}
        <div className="absolute left-6 sm:left-1/2 top-0 bottom-0 w-1 bg-gradient-to-b from-primary/20 via-secondary/20 to-accent/20 sm:-translate-x-1/2 rounded-full" />

        <div className="relative space-y-4 sm:space-y-6">
          {lessons.map((lesson, index) => {
            const colorSet = lessonColors[index % lessonColors.length];
            const IconComponent = colorSet.icon;
            const isEven = index % 2 === 0;
            const progress = progressMap.get(lesson.id);
            const completed = !!progress?.completed_at;
            const stars = getStarsForScore(progress?.score ?? null);
            const locked = false;

            return (
              <motion.div
                key={lesson.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className={cn(
                  "flex items-start gap-3 sm:gap-4",
                  // On mobile: always left-aligned. On desktop: zigzag
                  "flex-row sm:items-center",
                  isEven ? "sm:flex-row" : "sm:flex-row-reverse"
                )}
              >
                {/* Lesson Node */}
                <div className={cn(
                  "shrink-0 sm:flex-1 flex",
                  "justify-start sm:justify-end",
                  !isEven && "sm:justify-start"
                )}>
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="relative group cursor-pointer"
                  >
                    <div
                      className={cn(
                        "w-12 h-12 sm:w-20 sm:h-20 rounded-full flex items-center justify-center shadow-lg transition-all",
                        colorSet.bg,
                        colorSet.shadow,
                        "hover:shadow-xl",
                        locked && "opacity-50 grayscale"
                      )}
                      onClick={() => {
                        if (locked) return;
                        setLabLessonId(lesson.id);
                        setLabLessonTitle(lesson.title);
                      }}
                    >
                      {completed ? (
                        <CheckCircle2 className="w-6 h-6 sm:w-10 sm:h-10 text-white" />
                      ) : locked ? (
                        <Lock className="w-5 h-5 sm:w-8 sm:h-8 text-white/70" />
                      ) : (
                        <IconComponent className="w-6 h-6 sm:w-10 sm:h-10 text-white" />
                      )}
                    </div>

                    {/* Lesson number badge */}
                    <div className="absolute -top-1 -right-1 w-5 h-5 sm:w-7 sm:h-7 bg-white dark:bg-background rounded-full shadow-md flex items-center justify-center text-xs sm:text-sm font-bold text-foreground border-2 border-muted">
                      {index + 1}
                    </div>

                    {/* Progress stars */}
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 flex gap-0.5">
                      {[1, 2, 3].map((starIndex) => (
                        <Star
                          key={starIndex}
                          className={cn(
                            "w-3 h-3 sm:w-4 sm:h-4",
                            starIndex <= stars 
                              ? "text-secondary fill-secondary" 
                              : "text-muted-foreground/30"
                          )}
                        />
                      ))}
                    </div>

                    {/* Delete button on hover — hidden on mobile */}
                    <div className={cn(
                      "absolute top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block",
                      isEven ? "-left-12" : "-right-12"
                    )}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 bg-background/80 backdrop-blur-sm shadow-sm text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          confirmDeleteLesson(lesson);
                        }}
                        title="Удалить урок"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </motion.div>
                </div>

                {/* Lesson Info Card */}
                <div className={cn(
                  "flex-1 min-w-0",
                  isEven ? "sm:text-left" : "sm:text-right"
                )}>
                  <div className={cn(
                    "inline-flex flex-col gap-2 w-full sm:max-w-[300px]",
                  )}>
                    {/* Main info card */}
                    <motion.div
                      whileHover={{ scale: 1.02 }}
                      className="p-3 rounded-xl bg-card shadow-sm border border-border/50 group/card"
                    >
                      {/* Title row */}
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-foreground text-sm sm:text-base truncate min-w-0 flex-1">{lesson.title}</h3>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 opacity-0 group-hover/card:opacity-100 transition-opacity shrink-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditing(lesson);
                          }}
                          title="Переименовать"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-muted-foreground" />
                        </Button>
                        {/* Mobile delete button */}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0 sm:hidden text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            confirmDeleteLesson(lesson);
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      
                      {lesson.description && (
                        <p className="text-xs sm:text-sm text-muted-foreground line-clamp-1 mt-1">
                          {lesson.description}
                        </p>
                      )}
                      
                      {/* Meta info */}
                      <div className="flex items-center gap-1.5 sm:gap-2 mt-2 flex-wrap">
                        <Badge variant="outline" className="text-xs font-normal">
                          {lesson.word_count || 0} слов
                        </Badge>
                        {completed && (
                          <Badge className="bg-green/20 text-green text-xs">
                            {progress?.score}%
                          </Badge>
                        )}
                        {activitiesMap.get(lesson.id)?.map((activity) => {
                          const ActivityIcon = getActivityIcon(activity.activity_type);
                          return (
                            <Badge 
                              key={activity.id} 
                              variant="secondary" 
                              className="text-xs gap-1 bg-accent/50"
                            >
                              <ActivityIcon className="w-3 h-3" />
                              <span className="hidden xs:inline">{getActivityLabel(activity.activity_type)}</span>
                            </Badge>
                          );
                        })}
                      </div>
                    </motion.div>

                    {/* Actions row */}
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <LessonShareButton
                        lessonId={lesson.id}
                        lessonTitle={lesson.title}
                        isPublic={lesson.is_public}
                        publicToken={lesson.public_token}
                        onUpdate={onRefresh}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1 sm:gap-1.5 text-muted-foreground hover:text-foreground h-7 sm:h-8 px-2 sm:px-3 text-xs sm:text-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingLessonId(lesson.id);
                          setEditingLessonTitle(lesson.title);
                        }}
                      >
                        <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span className="hidden xs:inline">Слова</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1 sm:gap-1.5 h-7 sm:h-8 px-2 sm:px-3 border-primary/50 text-primary hover:bg-primary/10 text-xs sm:text-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLabLessonId(lesson.id);
                          setLabLessonTitle(lesson.title);
                        }}
                      >
                        <FlaskConical className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span className="hidden xs:inline">Лаборатория</span>
                      </Button>
                      <Button
                        size="sm"
                        className={cn(
                          "gap-1 sm:gap-1.5 text-white h-7 sm:h-8 px-3 sm:px-4 shadow-md text-xs sm:text-sm",
                          colorSet.bg,
                          "hover:opacity-90"
                        )}
                        onClick={(e) => {
                          e.stopPropagation();
                          setPlayingLabLessonId(lesson.id);
                          setPlayingLabLessonTitle(lesson.title);
                        }}
                        disabled={locked}
                      >
                        <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span>Начать</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
      </>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingLesson} onOpenChange={() => setEditingLesson(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Редактировать урок</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Название урока</label>
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Введите название"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Описание</label>
              <Textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Введите описание урока"
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingLesson(null)}>
                Отмена
              </Button>
              <Button onClick={saveEdit} className="bg-primary text-white">
                <Save className="w-4 h-4 mr-2" />
                Сохранить
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Lesson Editor Sheet */}
      {editingLessonId && (
        <LessonEditor
          lessonId={editingLessonId}
          lessonTitle={editingLessonTitle}
          courseId={courseId}
          courseTitle={courseTitle}
          targetLanguage={targetLanguage}
          languageProfileId={languageProfileId}
          onClose={() => setEditingLessonId(null)}
          onUpdate={() => onRefresh?.()}
          onWordCountChange={onLessonWordCountChange}
        />
      )}

      {/* Lesson Lab Sheet */}
      {labLessonId && (
        <LessonLab
          lessonId={labLessonId}
          lessonTitle={labLessonTitle}
          courseId={courseId}
          onClose={() => setLabLessonId(null)}
          onUpdate={() => onRefresh?.()}
        />
      )}

      {/* Lesson Lab Player — rendered in a portal so it truly covers the full screen
          even when LessonPath is nested inside animated/layout containers. */}
      {playingLabLessonId && playerPortalContainer &&
        createPortal(
          <ErrorBoundary
            onClose={() => setPlayingLabLessonId(null)}
            fallbackMessage="Ошибка при воспроизведении урока. Попробуйте ещё раз."
          >
            <LessonLabPlayer
              lessonId={playingLabLessonId}
              lessonTitle={playingLabLessonTitle}
              courseId={courseId}
              courseTitle={courseTitle}
              onClose={() => setPlayingLabLessonId(null)}
              onComplete={() => onRefresh?.()}
            />
          </ErrorBoundary>,
          playerPortalContainer
        )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deletingLessonId} onOpenChange={(open) => !open && setDeletingLessonId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              Удалить урок?
            </DialogTitle>
            <DialogDescription className="pt-2">
              Вы уверены, что хотите удалить урок <strong>"{deletingLessonTitle}"</strong>? 
              Все слова урока будут перемещены в общий словарь модуля, но блоки урока будут удалены безвозвратно.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setDeletingLessonId(null)}
            >
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Удалить урок
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface StudentPathViewProps {
  lessons: Lesson[];
  progressMap: Map<string, LessonProgress>;
  onStart: (lessonId: string) => void;
  onLockedTap: (lessonId: string) => void;
  lockedTooltipId: string | null;
  justUnlockedId?: string | null;
  activeLessonId?: string | null;
}

function StudentPathView({ lessons, progressMap, onStart, onLockedTap, lockedTooltipId, justUnlockedId, activeLessonId }: StudentPathViewProps) {
  const statuses: Array<"completed" | "current" | "locked"> = [];
  let currentAssigned = false;
  let currentLessonId: string | null = null;
  for (const lesson of lessons) {
    const completed = !!progressMap.get(lesson.id)?.completed_at;
    if (completed) {
      statuses.push("completed");
    } else if (!currentAssigned) {
      statuses.push("current");
      currentLessonId = lesson.id;
      currentAssigned = true;
    } else {
      statuses.push("locked");
    }
  }

  const activeLessonIndex = activeLessonId
    ? lessons.findIndex((lesson) => lesson.id === activeLessonId)
    : -1;
  const activeLessonIsAvailable = activeLessonIndex >= 0 && statuses[activeLessonIndex] !== "locked";
  const animatedLessonId = activeLessonIsAvailable
    ? activeLessonId
    : justUnlockedId || currentLessonId;

  // Layout — compute (x, y) for each lesson on a smooth sine-wave path
  const NODE = 76;             // node diameter
  const STEP_Y = 132;          // vertical distance between nodes
  const AMPLITUDE = 90;        // horizontal sway from center
  const TOP_PAD = 60;
  const BOTTOM_PAD = 60;
  const VIEW_W = 320;          // logical viewBox width (centered)
  const cx = VIEW_W / 2;

  const points = lessons.map((_, i) => ({
    x: cx + Math.sin((i / 1.6) * Math.PI) * AMPLITUDE,
    y: TOP_PAD + i * STEP_Y,
  }));
  const height = (lessons.length > 0 ? points[points.length - 1].y : 0) + BOTTOM_PAD;

  // Build smooth cubic bezier through points
  const buildPath = () => {
    if (points.length === 0) return "";
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const midY = (p0.y + p1.y) / 2;
      d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
    }
    return d;
  };
  const pathD = buildPath();

  return (
    <TooltipProvider delayDuration={0}>
      <div className="relative w-full">

        <div
          className="relative mx-auto"
          style={{ width: VIEW_W, height, maxWidth: "100%" }}
        >
          {/* SVG path */}
          <svg
            viewBox={`0 0 ${VIEW_W} ${height}`}
            className="absolute inset-0 w-full h-full"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="pathGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.55" />
                <stop offset="50%" stopColor="hsl(var(--secondary))" stopOpacity="0.5" />
                <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity="0.55" />
              </linearGradient>
            </defs>
            {/* Soft outer glow */}
            <path
              d={pathD}
              fill="none"
              stroke="hsl(var(--primary) / 0.22)"
              strokeWidth={14}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Main path */}
            <path
              d={pathD}
              fill="none"
              stroke="url(#pathGradient)"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Nodes */}
          {lessons.map((lesson, index) => {
            const colorSet = lessonColors[index % lessonColors.length];
            const Icon = colorSet.icon;
            const status = statuses[index];
            const locked = status === "locked";
            const isCurrent = status === "current";
            const completed = status === "completed";
            const isAnimated = animatedLessonId === lesson.id;
            const isUnlockAnimation = isAnimated && justUnlockedId === lesson.id && !activeLessonIsAvailable;
            const p = points[index];

            return (
              <div
                key={lesson.id}
                className="absolute flex flex-col items-center"
                style={{
                  left: `${(p.x / VIEW_W) * 100}%`,
                  top: p.y,
                  transform: `translate(-50%, -${NODE / 2}px)`,
                  width: NODE + 40,
                }}
              >
                <Tooltip open={locked && lockedTooltipId === lesson.id}>
                  <TooltipTrigger asChild>
                    <motion.button
                      type="button"
                      whileHover={!locked ? { scale: 1.08, y: -2 } : {}}
                      whileTap={!locked ? { scale: 0.95 } : {}}
                      animate={
                        isUnlockAnimation
                          ? {
                              scale: [0.6, 1.2, 1],
                              boxShadow: [
                                "0 0 0 0 rgba(255,255,255,0)",
                                "0 0 0 24px rgba(255,255,255,0.5)",
                                "0 0 0 0 rgba(255,255,255,0)",
                              ],
                            }
                          : isAnimated
                          ? { boxShadow: ["0 0 0 0 rgba(255,255,255,0.55)", "0 0 0 18px rgba(255,255,255,0)"] }
                          : { boxShadow: "0 0 0 0 rgba(255,255,255,0)" }
                      }
                      transition={
                        isUnlockAnimation
                          ? { duration: 1.2, ease: "easeOut" }
                          : isAnimated
                          ? { duration: 1.6, repeat: Infinity }
                          : { duration: 0.3 }
                      }
                      onClick={() => (locked ? onLockedTap(lesson.id) : onStart(lesson.id))}
                      className={cn(
                        "relative rounded-full flex items-center justify-center shadow-xl transition-all border-4 border-background",
                        colorSet.bg,
                        isAnimated ? "ring-4 ring-white/60 shadow-[0_0_30px_-4px_rgba(255,255,255,0.5)]" : colorSet.shadow,
                        locked && "opacity-60 grayscale cursor-not-allowed",
                        !locked && "cursor-pointer hover:shadow-2xl"
                      )}
                      style={{ width: NODE, height: NODE }}
                    >
                      <Icon className="w-9 h-9 drop-shadow text-white" />

                      <div className="absolute -top-1 -left-1 w-6 h-6 bg-background rounded-full shadow-md flex items-center justify-center text-xs font-bold text-foreground border-2 border-muted">
                        {index + 1}
                      </div>

                      {completed && (
                        <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-green flex items-center justify-center shadow-md border-2 border-background">
                          <CheckCircle2 className="w-4 h-4 text-white" />
                        </div>
                      )}
                      {locked && (
                        <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-muted flex items-center justify-center shadow-md border-2 border-background">
                          <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                      )}
                      {isAnimated && !completed && !locked && (
                        <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-md border-2 border-background">
                          <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
                        </div>
                      )}
                    </motion.button>
                  </TooltipTrigger>

                  <TooltipContent side="bottom">
                    Заверши предыдущий урок, чтобы открыть
                  </TooltipContent>
                </Tooltip>

                <button
                  type="button"
                  onClick={() => (locked ? onLockedTap(lesson.id) : onStart(lesson.id))}
                  disabled={locked}
                  className={cn(
                    "mt-2 px-2 py-0.5 rounded-full text-xs font-bold text-center max-w-[140px] truncate transition-all",
                    completed ? "text-foreground/80" : "text-muted-foreground",
                    !locked && "cursor-pointer hover:scale-105 hover:text-foreground hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-primary/50",
                    locked && "cursor-not-allowed opacity-60"
                  )}
                >
                  {lesson.title}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </TooltipProvider>
  );
}
