import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { 
  Users, Trash2, TrendingUp, Award, Target, BookOpen, 
  UserPlus, Copy, Check, ClipboardList, Gamepad2, Loader2,
  BarChart3, AlertTriangle, Brain, ChevronRight, Zap, Globe, Pencil
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLanguageDisplayName, getCanonicalLanguageCode } from "@/lib/languageNames";
import { getPlatformLanguage } from "@/lib/platformLanguage";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { analyticsService, StudentStats } from "@/services/analyticsService";

interface ChildProfile {
  id: string;
  display_name: string;
  xp: number;
  level: number;
  streak_days: number;
  avatar_url: string | null;
  /** Language the student picked during onboarding. */
  learning_language?: string | null;
}

interface Relationship {
  id: string;
  child_user_id: string;
  relationship_type: string;
  assigned_language?: string | null;
  profile: ChildProfile | null;
}

interface Lesson {
  id: string;
  title: string;
  order_index: number;
}

interface Course {
  id: string;
  name: string;
  cover_color: string;
}

interface Module {
  id: string;
  title: string;
  target_language: string;
  course_id: string | null;
  cover_image_url: string | null;
  words?: Word[];
  lessons?: Lesson[];
}

interface Word {
  id: string;
  word: string;
  translation: string;
}

interface StudentAssignment {
  id: string;
  title: string;
  assignment_type: string;
  game_type: string | null;
  is_completed: boolean;
  student_id: string;
  module_id: string | null;
  lesson_id: string | null;
  has_started: boolean;
}

interface StudentsListProps {
  relationships: Relationship[];
  userId: string | undefined;
  onRelationshipsChange: () => void;
  onViewStudentDetails?: (studentId: string) => void;
}

export function StudentsList({ relationships, userId, onRelationshipsChange, onViewStudentDetails }: StudentsListProps) {
  const { toast } = useToast();
  const [showAddChild, setShowAddChild] = useState(false);
  const [showAssignTask, setShowAssignTask] = useState(false);
  const [copied, setCopied] = useState(false);
  
  // Assignment state
  const [selectedStudent, setSelectedStudent] = useState<Relationship | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [languageOverride, setLanguageOverride] = useState<string>("");
  const [selectedModule, setSelectedModule] = useState<string>("");
  const [selectedLesson, setSelectedLesson] = useState<string>("");
  const [assignmentType, setAssignmentType] = useState<string>("course");
  const [gameType, setGameType] = useState<string>("blaster");
  const [selectedWords, setSelectedWords] = useState<string[]>([]);
  const [assignmentTitle, setAssignmentTitle] = useState("");
  const [assignmentDescription, setAssignmentDescription] = useState("");
  const [isCreatingAssignment, setIsCreatingAssignment] = useState(false);

  const [studentStats, setStudentStats] = useState<Record<string, StudentStats>>({});
  const [statsLoading, setStatsLoading] = useState(false);
  const [studentAssignments, setStudentAssignments] = useState<Record<string, StudentAssignment[]>>({});

  const inviteLink = `${window.location.origin}/auth?invite=${userId}`;

  useEffect(() => {
    if (!userId) return;
    void fetchModules();
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    // Статистика и задания загружаются вместе, чтобы карточки учеников
    // наполнялись данными единовременно
    void Promise.all([loadStudentStats(), loadStudentAssignments()]);
  }, [userId, relationships]);

  const loadStudentStats = async () => {
    if (!userId) return;
    setStatsLoading(true);
    try {
      const stats = await analyticsService.getStudentStats(userId);
      const statsMap: Record<string, StudentStats> = {};
      stats.forEach(s => { statsMap[s.id] = s; });
      setStudentStats(statsMap);
    } catch (error) {
      console.error("Error loading student stats:", error);
    } finally {
      setStatsLoading(false);
    }
  };

  const loadStudentAssignments = async () => {
    if (!userId) return;
    try {
      const childIds = relationships.map(r => r.child_user_id);
      if (childIds.length === 0) {
        setStudentAssignments({});
        return;
      }

      // Задания и прогресс запрашиваем параллельно
      const [assignmentsRes, progressRes] = await Promise.all([
        supabase
          .from("student_assignments")
          .select("id, title, assignment_type, game_type, is_completed, student_id, module_id, lesson_id")
          .eq("teacher_id", userId)
          .in("student_id", childIds),
        supabase
          .from("lesson_progress")
          .select("user_id, lesson_id")
          .in("user_id", childIds),
      ]);

      const { data, error } = assignmentsRes;
      if (error) throw error;
      const progressData = progressRes.data;
      
      const progressSet = new Set(
        (progressData || []).map(p => `${p.user_id}:${p.lesson_id}`)
      );

      // Also get lessons per module for module-type assignments
      const moduleIds = [...new Set((data || []).filter(a => a.module_id).map(a => a.module_id!))];
      let moduleLessons: Record<string, string[]> = {};
      if (moduleIds.length > 0) {
        const { data: lessonsData } = await supabase
          .from("lessons")
          .select("id, module_id")
          .in("module_id", moduleIds);
        for (const l of (lessonsData || [])) {
          if (!moduleLessons[l.module_id]) moduleLessons[l.module_id] = [];
          moduleLessons[l.module_id].push(l.id);
        }
      }

      const assignmentsWithStatus: Record<string, StudentAssignment[]> = {};
      for (const a of (data || [])) {
        let has_started = false;
        if (a.is_completed) {
          has_started = true;
        } else if (a.lesson_id) {
          has_started = progressSet.has(`${a.student_id}:${a.lesson_id}`);
        } else if (a.module_id && moduleLessons[a.module_id]) {
          has_started = moduleLessons[a.module_id].some(lid => progressSet.has(`${a.student_id}:${lid}`));
        }
        if (!assignmentsWithStatus[a.student_id]) assignmentsWithStatus[a.student_id] = [];
        assignmentsWithStatus[a.student_id].push({ ...a, has_started });
      }
      setStudentAssignments(assignmentsWithStatus);
    } catch (error) {
      console.error("Error loading assignments:", error);
    }
  };

  const getAssignmentStatus = (a: StudentAssignment): { label: string; color: string } => {
    if (a.is_completed) return { label: "Завершён", color: "text-green border-green/30 bg-green/10" };
    if (a.has_started) return { label: "Начат", color: "text-secondary border-secondary/30 bg-secondary/10" };
    return { label: "Не начат", color: "text-muted-foreground border-muted-foreground/30 bg-muted/50" };
  };

  const fetchModules = async () => {
    if (!userId) return;
    
    const [modulesRes, coursesRes] = await Promise.all([
      supabase
        .from("modules")
        .select("id, title, target_language, course_id, cover_image_url")
        .eq("owner_id", userId),
      supabase
        .from("courses")
        .select("id, name, cover_color")
        .eq("owner_id", userId),
    ]);

    if (modulesRes.error) {
      console.error("Error fetching modules:", modulesRes.error);
      return;
    }
    if (coursesRes.error) {
      console.error("Error fetching courses:", coursesRes.error);
    }

    // Слова и уроки для всех модулей — двумя запросами вместо N+1
    const moduleIds = (modulesRes.data || []).map(m => m.id);
    let wordsByModule: Record<string, { id: string; word: string; translation: string }[]> = {};
    let lessonsByModule: Record<string, { id: string; title: string; order_index: number }[]> = {};

    if (moduleIds.length > 0) {
      const [wordsRes, lessonsRes] = await Promise.all([
        supabase
          .from("words")
          .select("id, word, translation, module_id")
          .in("module_id", moduleIds),
        supabase
          .from("lessons")
          .select("id, title, order_index, module_id")
          .in("module_id", moduleIds)
          .order("order_index", { ascending: true }),
      ]);

      for (const w of wordsRes.data || []) {
        if (!w.module_id) continue;
        (wordsByModule[w.module_id] ||= []).push({ id: w.id, word: w.word, translation: w.translation });
      }
      for (const l of lessonsRes.data || []) {
        if (!l.module_id) continue;
        (lessonsByModule[l.module_id] ||= []).push({ id: l.id, title: l.title, order_index: l.order_index });
      }
    }

    const modulesWithData = (modulesRes.data || []).map((module) => ({
      id: module.id,
      title: module.title,
      target_language: module.target_language,
      course_id: module.course_id,
      cover_image_url: module.cover_image_url,
      words: wordsByModule[module.id] || [],
      lessons: lessonsByModule[module.id] || [],
    }));

    setModules(modulesWithData);
    setCourses((coursesRes.data as Course[]) || []);
  };


  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      toast({
        title: "Скопировано!",
        description: "Ссылка-приглашение скопирована в буфер обмена",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Ошибка",
        description: "Не удалось скопировать ссылку",
        variant: "destructive",
      });
    }
  };

  const removeRelationship = async (relationshipId: string) => {
    try {
      const { error } = await supabase
        .from("user_relationships")
        .delete()
        .eq("id", relationshipId);

      if (error) throw error;

      onRelationshipsChange();
      
      toast({
        title: "Готово",
        description: "Ученик удалён",
      });
    } catch (error) {
      console.error("Error removing relationship:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось удалить связь",
        variant: "destructive",
      });
    }
  };

  const openAssignTask = (relationship: Relationship) => {
    setSelectedStudent(relationship);
    setShowAssignTask(true);
    setSelectedModule("");
    setSelectedLesson("");
    setSelectedWords([]);
    setAssignmentTitle("");
    setAssignmentDescription("");
    setLanguageOverride("");
  };

  const updateAssignedLanguage = async (relationshipId: string, language: string | null) => {
    try {
      const { error } = await supabase
        .from("user_relationships")
        .update({ assigned_language: language })
        .eq("id", relationshipId);
      if (error) throw error;
      onRelationshipsChange();
      toast({ title: "Язык обновлён" });
    } catch (e) {
      console.error("Error updating assigned_language:", e);
      toast({ title: "Ошибка", description: "Не удалось обновить язык", variant: "destructive" });
    }
  };

  const toggleWordSelection = (wordId: string) => {
    setSelectedWords(prev => 
      prev.includes(wordId) 
        ? prev.filter(id => id !== wordId)
        : [...prev, wordId]
    );
  };

  const selectAllWords = () => {
    const module = modules.find(m => m.id === selectedModule);
    if (module?.words) {
      setSelectedWords(module.words.map(w => w.id));
    }
  };

  const deselectAllWords = () => {
    setSelectedWords([]);
  };

  const createAssignment = async () => {
    if (!selectedStudent || !selectedModule) {
      toast({
        title: "Ошибка",
        description: "Выберите модуль",
        variant: "destructive",
      });
      return;
    }

    if (assignmentType === "game" && selectedWords.length === 0) {
      toast({
        title: "Ошибка",
        description: "Выберите слова для игры",
        variant: "destructive",
      });
      return;
    }

    if (assignmentType === "lesson" && !selectedLesson) {
      toast({
        title: "Ошибка",
        description: "Выберите урок",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingAssignment(true);

    try {
      const module = modules.find(m => m.id === selectedModule);
      const lesson = module?.lessons?.find(l => l.id === selectedLesson);
      
      let title = assignmentTitle.trim();
      if (!title) {
        if (assignmentType === "game") {
          title = `${gameType === "blaster" ? "Бластер" : "Сопоставление"}: ${module?.title}`;
        } else if (assignmentType === "lesson" && lesson) {
          title = `Урок: ${lesson.title}`;
        } else {
          title = `Модуль: ${module?.title}`;
        }
      }

      const { error } = await supabase
        .from("student_assignments")
        .insert({
          teacher_id: userId,
          student_id: selectedStudent.child_user_id,
          module_id: selectedModule,
          lesson_id: assignmentType === "lesson" ? selectedLesson : null,
          assignment_type: assignmentType,
          game_type: assignmentType === "game" ? gameType : null,
          word_ids: assignmentType === "game" ? selectedWords : null,
          title,
          description: assignmentDescription.trim() || null,
        });

      if (error) throw error;

      toast({
        title: "Задание назначено! 📚",
        description: `${selectedStudent.profile?.display_name || "Ученик"} получил новое задание`,
      });

      setShowAssignTask(false);
      setSelectedStudent(null);
    } catch (error) {
      console.error("Error creating assignment:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось назначить задание",
        variant: "destructive",
      });
    } finally {
      setIsCreatingAssignment(false);
    }
  };

  const selectedModuleData = modules.find(m => m.id === selectedModule);
  const uiLang = getPlatformLanguage();

  // All target languages present in this teacher's module library,
  // plus languages students picked during onboarding.
  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const m of modules) if (m.target_language) set.add(m.target_language);
    for (const r of relationships) {
      const onboarded = r.profile?.learning_language;
      if (!onboarded) continue;
      const canonical = getCanonicalLanguageCode(onboarded);
      const already = Array.from(set).some(
        (l) => getCanonicalLanguageCode(l) === canonical,
      );
      if (!already) set.add(onboarded);
    }
    return Array.from(set).sort();
  }, [modules, relationships]);

  /**
   * Language shown for a student: teacher's manual choice wins, otherwise the
   * language the student selected during onboarding (matched to the teacher's
   * own module languages when possible).
   */
  const getStudentLanguage = (rel: Relationship): string => {
    if (rel.assigned_language) return rel.assigned_language;
    const onboarded = rel.profile?.learning_language;
    if (!onboarded) return "";
    const canonical = getCanonicalLanguageCode(onboarded);
    return (
      availableLanguages.find((l) => getCanonicalLanguageCode(l) === canonical) ||
      onboarded
    );
  };

  // Effective language filter for the assign dialog: dialog override → student's language
  const effectiveLanguage =
    languageOverride || (selectedStudent ? getStudentLanguage(selectedStudent) : "");

  // Modules filtered by language, then grouped by course
  const modulesByCourse = useMemo(() => {
    const canonical = getCanonicalLanguageCode(effectiveLanguage);
    const filtered = effectiveLanguage
      ? modules.filter(m => getCanonicalLanguageCode(m.target_language) === canonical)
      : modules;
    const groups = new Map<string | "orphan", Module[]>();
    for (const m of filtered) {
      const key = m.course_id || "orphan";
      const arr = groups.get(key) || [];
      arr.push(m);
      groups.set(key, arr);
    }
    return groups;
  }, [modules, effectiveLanguage]);


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <Users className="w-6 h-6" />
          Мои ученики ({relationships.length})
        </h2>
        <Button
          onClick={() => setShowAddChild(true)}
          className="bg-primary text-white font-bold rounded-xl gap-2"
        >
          <UserPlus className="w-5 h-5" />
          Добавить
        </Button>
      </div>

      {relationships.length === 0 ? (
        <div className="bg-muted/50 rounded-2xl p-8 text-center">
          <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-bold mb-2">Пока нет учеников</h3>
          <p className="text-muted-foreground mb-4">
            Пригласите учеников по ссылке
          </p>
          <Button
            onClick={() => setShowAddChild(true)}
            className="bg-primary text-white font-bold rounded-xl gap-2"
          >
            <UserPlus className="w-5 h-5" />
            Пригласить ученика
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {relationships.map((rel, index) => (
            <motion.div
              key={rel.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="bg-card rounded-2xl shadow-lg border overflow-hidden hover:shadow-xl transition-shadow"
            >
              {/* Card Header with gradient accent */}
              <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-4 sm:p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 bg-primary/15 rounded-2xl flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-foreground text-base sm:text-lg truncate">
                        {rel.profile?.display_name || "Ученик"}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <Badge variant="secondary" className="text-xs">Ур. {rel.profile?.level ?? "?"}</Badge>
                        {(rel.profile?.streak_days ?? 0) > 0 && (
                          <span className="text-xs text-muted-foreground">🔥 {rel.profile!.streak_days} дн.</span>
                        )}
                        {(() => {
                          const stats = studentStats[rel.child_user_id];
                          if (stats?.last_activity) {
                            const lastDate = new Date(stats.last_activity);
                            const now = new Date();
                            const diffMs = now.getTime() - lastDate.getTime();
                            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                            let label = "";
                            if (diffDays === 0) label = "Сегодня";
                            else if (diffDays === 1) label = "Вчера";
                            else if (diffDays < 7) label = `${diffDays} дн. назад`;
                            else label = lastDate.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
                            return (
                              <span className="text-xs text-muted-foreground">📅 {label}</span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      {/* Learning language: from onboarding, teacher can override */}
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                        <span className="text-xs text-muted-foreground">Язык:</span>
                        <Select
                          value={getStudentLanguage(rel) || "__none__"}
                          onValueChange={(val) =>
                            updateAssignedLanguage(rel.id, val === "__none__" ? null : val)
                          }
                        >
                          <SelectTrigger className="h-7 px-2 text-xs w-auto min-w-[110px] gap-1 border-primary/30 bg-primary/5 hover:bg-primary/10">
                            <SelectValue placeholder="Не выбран" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">— Не выбран —</SelectItem>

                            {availableLanguages.map((lang) => (
                              <SelectItem key={lang} value={lang}>
                                {getLanguageDisplayName(lang, uiLang)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive/60 hover:text-destructive hover:bg-destructive/10 shrink-0 h-8 w-8"
                    onClick={() => removeRelationship(rel.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>


              {rel.profile ? (
                (() => {
                  const stats = studentStats[rel.child_user_id];
                  const accuracy = stats?.accuracy ?? 0;
                  const accuracyColor = accuracy >= 80 ? "text-green" : accuracy >= 60 ? "text-secondary" : "text-destructive";
                  
                  return (
                    <div className="p-4 sm:p-5 pt-3 space-y-3">
                      {/* Stats Grid */}
                      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                        <div className="bg-primary/8 rounded-xl p-2 sm:p-2.5 text-center">
                          <Zap className="w-4 h-4 text-primary mx-auto mb-0.5" />
                          <p className="text-sm sm:text-base font-bold text-primary">{rel.profile.xp}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground">XP</p>
                        </div>
                        <div className="bg-secondary/15 rounded-xl p-2 sm:p-2.5 text-center">
                          <BookOpen className="w-4 h-4 text-secondary mx-auto mb-0.5" />
                          <p className="text-sm sm:text-base font-bold">{stats?.words_learned ?? "—"}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground">Слов</p>
                        </div>
                        <div className="bg-accent/15 rounded-xl p-2 sm:p-2.5 text-center">
                          <Target className="w-4 h-4 text-accent mx-auto mb-0.5" />
                          <p className={`text-sm sm:text-base font-bold ${accuracyColor}`}>{stats ? `${accuracy}%` : "—"}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground">Точность</p>
                        </div>
                        <div className="bg-green/15 rounded-xl p-2 sm:p-2.5 text-center">
                          <BarChart3 className="w-4 h-4 text-green mx-auto mb-0.5" />
                          <p className="text-sm sm:text-base font-bold">{stats?.total_answers ?? "—"}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground">Ответов</p>
                        </div>
                      </div>

                      {/* Accuracy bar */}
                      {stats && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-muted-foreground">Точность</span>
                            <span className={`font-bold ${accuracyColor}`}>{accuracy}%</span>
                          </div>
                          <Progress value={accuracy} className="h-1.5" />
                        </div>
                      )}

                      {/* Weak words */}
                      {stats && stats.weak_words.length > 0 && (
                        <div>
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <AlertTriangle className="w-4 h-4 text-destructive" />
                            <span className="text-xs sm:text-sm font-medium">Сложные слова</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {stats.weak_words.slice(0, 3).map((word) => (
                              <Badge key={word.id} variant="outline" className="text-[10px] sm:text-xs bg-destructive/10 text-destructive border-destructive/30">
                                {word.word} ({word.incorrect_count})
                              </Badge>
                            ))}
                            {stats.weak_words.length > 3 && (
                              <Badge variant="outline" className="text-[10px] sm:text-xs">+{stats.weak_words.length - 3}</Badge>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Last Assignment */}
                      {(() => {
                        const assignments = studentAssignments[rel.child_user_id];
                        if (!assignments || assignments.length === 0) return null;
                        const sorted = [...assignments].sort((a, b) => b.id.localeCompare(a.id));
                        const last = sorted[0];
                        const status = getAssignmentStatus(last);
                        return (
                          <div className="bg-muted/40 rounded-xl p-2.5 sm:p-3">
                            <div className="flex items-center gap-1.5 mb-1">
                              <ClipboardList className="w-4 h-4 text-primary" />
                              <span className="text-xs sm:text-sm font-medium">Последнее задание</span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm text-foreground truncate flex-1">{last.title}</span>
                              <Badge variant="outline" className={`text-[10px] sm:text-xs px-1.5 py-0 shrink-0 ${status.color}`}>
                                {status.label}
                              </Badge>
                            </div>
                            {assignments.length > 1 && (
                              <span className="text-[10px] sm:text-xs text-muted-foreground">и ещё {assignments.length - 1}</span>
                            )}
                          </div>
                        );
                      })()}

                      {/* Actions */}
                      <div className="flex gap-2 pt-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 gap-1.5 text-xs sm:text-sm h-9"
                          onClick={() => openAssignTask(rel)}
                        >
                          <ClipboardList className="w-4 h-4" />
                          Задание
                        </Button>
                        {onViewStudentDetails && (
                          <Button
                            size="sm"
                            className="gap-1.5 text-xs sm:text-sm bg-primary text-white h-9"
                            onClick={() => onViewStudentDetails(rel.child_user_id)}
                          >
                            <ChevronRight className="w-4 h-4" />
                            Подробнее
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <p className="text-muted-foreground text-center py-4 text-sm p-5">
                  Профиль не найден
                </p>
              )}
            </motion.div>
          ))}
        </div>
      )}

      {/* Add Student Dialog */}
      <Dialog open={showAddChild} onOpenChange={setShowAddChild}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить ученика</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Ссылка-приглашение</Label>
              <div className="flex gap-2">
                <Input
                  value={inviteLink}
                  readOnly
                  className="text-sm"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={copyInviteLink}
                >
                  {copied ? <Check className="w-4 h-4 text-green" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Отправьте эту ссылку ученику для регистрации. 
                Только пользователи с ролью учителя или родителя могут добавлять учеников.
              </p>
            </div>

            <Button
              variant="outline"
              onClick={() => setShowAddChild(false)}
              className="w-full"
            >
              Закрыть
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Task Dialog */}
      <Dialog open={showAssignTask} onOpenChange={setShowAssignTask}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5" />
              Назначить задание
            </DialogTitle>
          </DialogHeader>
          
          {selectedStudent && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-xl p-3 flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">{selectedStudent.profile?.display_name || "Ученик"}</p>
                  <p className="text-xs text-muted-foreground">Получит это задание</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Тип задания</Label>
                <Select value={assignmentType} onValueChange={(val) => {
                  setAssignmentType(val);
                  if (val !== "lesson") setSelectedLesson("");
                }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="course">📚 Весь модуль</SelectItem>
                    <SelectItem value="lesson">📖 Конкретный урок</SelectItem>
                    <SelectItem value="game">🎮 Игра с выбранными словами</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Language filter */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label className="flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-primary" />
                    Язык обучения
                  </Label>
                  {getStudentLanguage(selectedStudent) && (
                    <span className="text-[11px] text-muted-foreground">
                      {selectedStudent.assigned_language ? "Закреплён" : "Из онбординга"}:{" "}
                      {getLanguageDisplayName(getStudentLanguage(selectedStudent), uiLang)}
                    </span>
                  )}
                </div>
                <Select
                  value={effectiveLanguage || "__all__"}
                  onValueChange={(val) => {
                    const next = val === "__all__" ? "" : val;
                    setLanguageOverride(next);
                    setSelectedModule("");
                    setSelectedLesson("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Все языки</SelectItem>
                    {availableLanguages.map((lang) => (
                      <SelectItem key={lang} value={lang}>
                        {getLanguageDisplayName(lang, uiLang)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedStudent.assigned_language &&
                  effectiveLanguage &&
                  effectiveLanguage !== selectedStudent.assigned_language && (
                    <button
                      type="button"
                      className="text-[11px] text-primary hover:underline"
                      onClick={() =>
                        updateAssignedLanguage(selectedStudent.id, effectiveLanguage)
                      }
                    >
                      Закрепить «{getLanguageDisplayName(effectiveLanguage, uiLang)}» за учеником
                    </button>
                  )}
                {!selectedStudent.assigned_language && effectiveLanguage && (
                  <button
                    type="button"
                    className="text-[11px] text-primary hover:underline"
                    onClick={() =>
                      updateAssignedLanguage(selectedStudent.id, effectiveLanguage)
                    }
                  >
                    Закрепить «{getLanguageDisplayName(effectiveLanguage, uiLang)}» за учеником
                  </button>
                )}
              </div>

              {/* Module gallery grouped by course */}
              <div className="space-y-2">
                <Label>Модуль</Label>
                {modulesByCourse.size === 0 ? (
                  <div className="border border-dashed rounded-xl p-6 text-center text-sm text-muted-foreground">
                    {effectiveLanguage
                      ? `Нет модулей на языке «${getLanguageDisplayName(effectiveLanguage, uiLang)}»`
                      : "Пока нет модулей"}
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                    {Array.from(modulesByCourse.entries()).map(([courseId, mods]) => {
                      const course =
                        courseId === "orphan"
                          ? null
                          : courses.find((c) => c.id === courseId);
                      return (
                        <div key={String(courseId)} className="space-y-2">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-6 h-6 rounded-md flex items-center justify-center shrink-0"
                              style={{ backgroundColor: course?.cover_color || "#94a3b8" }}
                            >
                              <BookOpen className="w-3.5 h-3.5 text-white" />
                            </div>
                            <h4 className="font-semibold text-sm text-foreground">
                              {course?.name || "Без курса"}
                            </h4>
                            <span className="text-xs text-muted-foreground">
                              · {mods.length}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {mods.map((mod) => {
                              const isSelected = selectedModule === mod.id;
                              return (
                                <button
                                  key={mod.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedModule(mod.id);
                                    setSelectedLesson("");
                                    setSelectedWords([]);
                                  }}
                                  className={cn(
                                    "text-left rounded-xl border-2 p-1.5 bg-card hover:shadow-md transition-all",
                                    isSelected
                                      ? "border-primary ring-2 ring-primary/30"
                                      : "border-transparent hover:border-primary/30"
                                  )}
                                >
                                  <div className="w-full aspect-square rounded-lg overflow-hidden mb-1.5 bg-muted">
                                    {mod.cover_image_url ? (
                                      <img
                                        src={mod.cover_image_url}
                                        alt={mod.title}
                                        loading="lazy"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full bg-gradient-to-br from-primary/20 via-secondary/10 to-accent/20 flex items-center justify-center">
                                        <BookOpen className="w-6 h-6 text-primary/50" />
                                      </div>
                                    )}
                                  </div>
                                  <p className="text-xs font-semibold line-clamp-2 leading-tight">
                                    {mod.title}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground mt-0.5">
                                    {mod.words?.length || 0} слов · {mod.lessons?.length || 0} ур.
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>


              {assignmentType === "lesson" && selectedModule && (
                <div className="space-y-2">
                  <Label>Урок</Label>
                  <Select value={selectedLesson} onValueChange={setSelectedLesson}>
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите урок" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedModuleData?.lessons?.map(lesson => (
                        <SelectItem key={lesson.id} value={lesson.id}>
                          {lesson.order_index + 1}. {lesson.title}
                        </SelectItem>
                      ))}
                      {(!selectedModuleData?.lessons || selectedModuleData.lessons.length === 0) && (
                        <div className="p-2 text-center text-muted-foreground text-sm">
                          В модуле нет уроков
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {assignmentType === "game" && selectedModule && (
                <>
                  <div className="space-y-2">
                    <Label>Тип игры</Label>
                    <Select value={gameType} onValueChange={setGameType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="blaster">
                          <div className="flex items-center gap-2">
                            <Gamepad2 className="w-4 h-4" />
                            Бластер
                          </div>
                        </SelectItem>
                        <SelectItem value="match">
                          <div className="flex items-center gap-2">
                            <Target className="w-4 h-4" />
                            Сопоставление пар
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Слова ({selectedWords.length} выбрано)</Label>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={selectAllWords}>
                          Все
                        </Button>
                        <Button variant="ghost" size="sm" onClick={deselectAllWords}>
                          Снять
                        </Button>
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto border rounded-xl p-2 space-y-1">
                      {selectedModuleData?.words?.map(word => (
                        <label
                          key={word.id}
                          className="flex items-center gap-2 p-2 hover:bg-muted/50 rounded-lg cursor-pointer"
                        >
                          <Checkbox
                            checked={selectedWords.includes(word.id)}
                            onCheckedChange={() => toggleWordSelection(word.id)}
                          />
                          <span className="font-medium">{word.word}</span>
                          <span className="text-muted-foreground">— {word.translation}</span>
                        </label>
                      ))}
                      {(!selectedModuleData?.words || selectedModuleData.words.length === 0) && (
                        <p className="text-center text-muted-foreground py-4">
                          В модуле нет слов
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label>Название задания (опционально)</Label>
                <Input
                  value={assignmentTitle}
                  onChange={(e) => setAssignmentTitle(e.target.value)}
                  placeholder="Автоматически из названия модуля/урока"
                />
              </div>

              <div className="space-y-2">
                <Label>Описание (опционально)</Label>
                <Textarea
                  value={assignmentDescription}
                  onChange={(e) => setAssignmentDescription(e.target.value)}
                  placeholder="Дополнительные инструкции для ученика..."
                  className="resize-none"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setShowAssignTask(false)}
                  className="flex-1"
                >
                  Отмена
                </Button>
                <Button
                  onClick={createAssignment}
                  disabled={isCreatingAssignment || !selectedModule || (assignmentType === "lesson" && !selectedLesson)}
                  className="flex-1 bg-primary text-white font-bold"
                >
                  {isCreatingAssignment ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Назначить"
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
