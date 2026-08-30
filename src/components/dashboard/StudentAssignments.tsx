import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ClipboardList, Gamepad2, BookOpen, CheckCircle, 
  Loader2, ChevronRight, ChevronDown, ChevronUp, Clock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { t } from "@/lib/i18n";
import { LessonPlayer } from "@/components/courses/LessonPlayer";
import { useIsMobile } from "@/hooks/use-mobile";

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  assignment_type: string;
  game_type: string | null;
  word_ids: string[] | null;
  module_id: string | null;
  lesson_id: string | null;
  is_completed: boolean;
  completed_at: string | null;
  due_date: string | null;
  created_at: string;
  teacher_profile?: {
    display_name: string;
  };
  module?: {
    title: string;
    cover_image_url: string | null;
  };
  lesson?: {
    title: string;
  };
}

interface StudentAssignmentsProps {
  userId: string;
}

export function StudentAssignments({ userId }: StudentAssignmentsProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCompleted, setShowCompleted] = useState(false);
  const [activeLesson, setActiveLesson] = useState<{ id: string; title: string; moduleId: string | null } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  useEffect(() => {
    setIsExpanded(!isMobile);
  }, [isMobile]);

  useEffect(() => {
    fetchAssignments();
  }, [userId]);


  const fetchAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from("student_assignments")
        .select("*")
        .eq("student_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const teacherIds = [...new Set((data || []).map(a => a.teacher_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", teacherIds);

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      const moduleIds = [...new Set((data || []).filter(a => a.module_id).map(a => a.module_id as string))];
      let moduleMap = new Map<string, { id: string; title: string; cover_image_url: string | null }>();
      
      if (moduleIds.length > 0) {
        const { data: modulesData } = await supabase
          .from("modules")
          .select("id, title, cover_image_url")
          .in("id", moduleIds);
        
        if (modulesData) {
          moduleMap = new Map(modulesData.map(m => [m.id, { id: m.id, title: m.title, cover_image_url: m.cover_image_url }]));
        }
      }

      const lessonIds = [...new Set((data || []).filter(a => a.lesson_id).map(a => a.lesson_id as string))];
      let lessonMap = new Map<string, { id: string; title: string }>();
      
      if (lessonIds.length > 0) {
        const { data: lessonsData } = await supabase
          .from("lessons")
          .select("id, title")
          .in("id", lessonIds);
        
        if (lessonsData) {
          lessonMap = new Map(lessonsData.map(l => [l.id, { id: l.id, title: l.title }]));
        }
      }

      const assignmentsWithTeacher: Assignment[] = (data || []).map(a => ({
        id: a.id,
        title: a.title,
        description: a.description,
        assignment_type: a.assignment_type,
        game_type: a.game_type,
        word_ids: a.word_ids,
        module_id: a.module_id,
        lesson_id: a.lesson_id,
        is_completed: a.is_completed,
        completed_at: a.completed_at,
        due_date: a.due_date,
        created_at: a.created_at,
        teacher_profile: profileMap.get(a.teacher_id) as { display_name: string } | undefined,
        module: a.module_id ? moduleMap.get(a.module_id) as { title: string; cover_image_url: string | null } | undefined : undefined,
        lesson: a.lesson_id ? lessonMap.get(a.lesson_id) as { title: string } | undefined : undefined,
      }));

      setAssignments(assignmentsWithTeacher);
    } catch (error) {
      console.error("Error fetching assignments:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const startAssignment = (assignment: Assignment) => {
    if (assignment.assignment_type === "lesson" && assignment.lesson_id) {
      // Open lesson player inline — no navigation to course structure
      setActiveLesson({
        id: assignment.lesson_id,
        title: assignment.lesson?.title || assignment.title,
        moduleId: assignment.module_id,
      });
    } else if (assignment.assignment_type === "game" && assignment.game_type) {
      const wordIdsParam = assignment.word_ids?.join(",") || "";
      navigate(`/course/${assignment.module_id}?game=${assignment.game_type}&words=${wordIdsParam}`);
    } else if (assignment.module_id) {
      navigate(`/course/${assignment.module_id}`);
    }
  };


  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (assignments.length === 0) return null;

  const pendingAssignments = assignments.filter(a => !a.is_completed);
  const completedAssignments = assignments.filter(a => a.is_completed);

  const AssignmentIcon = ({ type, gameType, className = "w-5 h-5" }: { type: string; gameType: string | null; className?: string }) => {
    if (type === "game") return <Gamepad2 className={`text-secondary-foreground ${className}`} />;
    return <BookOpen className={`text-accent-foreground ${className}`} />;
  };

  return (
    <div className="space-y-4 mb-6">
      {/* Active assignments */}
      {pendingAssignments.length > 0 && (
        <>
          <button
            onClick={() => setIsExpanded(prev => !prev)}
            className="w-full flex items-center justify-between gap-2 bg-white/10 hover:bg-white/15 active:bg-white/20 border border-white/20 rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 transition-colors"
            aria-expanded={isExpanded}
          >
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-white" />
              <span className="text-base sm:text-lg font-bold text-white">{t("activeAssignments")}</span>
              <Badge variant="secondary" className="ml-1 bg-white/20 text-white border-white/10 hover:bg-white/25">
                {pendingAssignments.length}
              </Badge>
            </div>
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown className="w-5 h-5 text-white/80" />
            </motion.div>
          </button>

          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="space-y-3 pt-1">
                  {pendingAssignments.map((assignment, index) => (
                    <motion.div
                      key={assignment.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 sm:p-4 border border-white/20 overflow-hidden"
                    >
                      <div className="grid grid-cols-[auto_1fr] gap-3 sm:gap-4 items-start">
                        {assignment.assignment_type === "course" && assignment.module?.cover_image_url ? (
                          <div className="w-28 sm:w-32 aspect-square rounded-xl overflow-hidden flex-shrink-0 relative">
                            <img
                              src={assignment.module.cover_image_url}
                              alt={assignment.module.title}
                              className="absolute inset-0 w-full h-full object-cover object-center"
                            />
                          </div>
                        ) : (
                          <div className={`w-28 sm:w-32 aspect-square rounded-xl flex items-center justify-center flex-shrink-0 ${
                            assignment.assignment_type === "game"
                              ? "bg-secondary"
                              : assignment.assignment_type === "lesson"
                              ? "bg-green"
                              : "bg-accent"
                          }`}>
                            <AssignmentIcon
                              type={assignment.assignment_type}
                              gameType={assignment.game_type}
                              className="w-10 h-10 sm:w-12 sm:h-12"
                            />
                          </div>
                        )}
                        <div className="flex flex-col justify-between min-w-0 min-h-28 sm:min-h-32 py-0.5">
                          <div className="min-w-0">
                            <h4 className="font-bold text-white text-sm sm:text-base leading-tight line-clamp-2">{assignment.title}</h4>
                            {assignment.lesson && (
                              <p className="text-white/80 text-xs sm:text-sm truncate mt-0.5">{t("lesson")}: {assignment.lesson.title}</p>
                            )}
                            {assignment.description && (
                              <p className="text-white/70 text-xs sm:text-sm mt-0.5 line-clamp-1 sm:line-clamp-2">{assignment.description}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 sm:mt-2">
                              <Badge variant="outline" className="text-[10px] sm:text-xs text-white/80 border-white/30">
                                {assignment.teacher_profile?.display_name || t("teacher")}
                              </Badge>
                              {assignment.assignment_type === "lesson" && (
                                <Badge className="bg-green/20 text-green text-[10px] sm:text-xs">{t("lesson")}</Badge>
                              )}
                              {assignment.game_type && (
                                <Badge className="bg-secondary/20 text-secondary text-[10px] sm:text-xs">
                                  {assignment.game_type === "blaster" ? t("blaster") :
                                   assignment.game_type === "match_pairs" ? t("matchPairs") :
                                   assignment.game_type === "plane" ? t("pilotCat") : t("game")}
                                </Badge>
                              )}
                              {assignment.due_date && (
                                <Badge variant="outline" className="text-[10px] sm:text-xs text-white/70 border-white/20">
                                  <Clock className="w-3 h-3 mr-1" />
                                  до {formatDate(assignment.due_date)}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <Button
                            size="sm"
                            onClick={() => startAssignment(assignment)}
                            className="bg-white text-primary hover:bg-white/90 gap-1 flex-shrink-0 self-end h-8 sm:h-9 text-xs sm:text-sm mt-2"
                          >
                            {t("start")}
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Completed assignments are hidden from the dashboard;
          completion is shown on the Courses page (module check) and lesson map. */}

      {activeLesson && (
        <LessonPlayer
          lessonId={activeLesson.id}
          lessonTitle={activeLesson.title}
          courseId={activeLesson.moduleId || undefined}
          isOpen={!!activeLesson}
          onClose={() => setActiveLesson(null)}
          onComplete={() => {
            fetchAssignments();
          }}
        />
      )}
    </div>
  );
}

