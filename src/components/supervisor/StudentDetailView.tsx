import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  ArrowLeft, User, Zap, Target, BookOpen, 
  Calendar, TrendingUp, AlertTriangle, Brain,
  Loader2, BarChart3, Award, ClipboardList,
  Trash2, CheckCircle2, BookCheck, Gamepad2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { analyticsService, StudentStats } from "@/services/analyticsService";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

interface StudentDetailViewProps {
  studentId: string;
  onBack: () => void;
}

interface Assignment {
  id: string;
  title: string;
  description: string | null;
  assignment_type: string;
  game_type: string | null;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
  module_id: string | null;
  lesson_id: string | null;
}

export function StudentDetailView({ studentId, onBack }: StudentDetailViewProps) {
  const { toast } = useToast();
  const [student, setStudent] = useState<StudentStats | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [assignmentToRemove, setAssignmentToRemove] = useState<Assignment | null>(null);
  const [removeAction, setRemoveAction] = useState<"unpin" | "complete">("unpin");

  useEffect(() => {
    loadStudentDetails();
    loadAssignments();
  }, [studentId]);

  const loadStudentDetails = async () => {
    setIsLoading(true);
    try {
      const stats = await analyticsService.getStudentDetailedStats(studentId);
      setStudent(stats);
    } catch (error) {
      console.error("Error loading student details:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadAssignments = async () => {
    try {
      const { data, error } = await supabase
        .from("student_assignments")
        .select("*")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      setAssignments(data || []);
    } catch (error) {
      console.error("Error loading assignments:", error);
    }
  };

  const handleUnpin = (assignment: Assignment) => {
    setAssignmentToRemove(assignment);
    setRemoveAction("unpin");
  };

  const handleComplete = (assignment: Assignment) => {
    setAssignmentToRemove(assignment);
    setRemoveAction("complete");
  };

  const confirmRemove = async () => {
    if (!assignmentToRemove) return;

    try {
      if (removeAction === "unpin") {
        // Simply delete the assignment
        const { error } = await supabase
          .from("student_assignments")
          .delete()
          .eq("id", assignmentToRemove.id);

        if (error) throw error;

        toast({
          title: "Материал откреплён",
          description: "Задание удалено из панели ученика",
        });
      } else {
        // Mark as completed - this moves it to "My Courses" for the student
        const { error } = await supabase
          .from("student_assignments")
          .update({
            is_completed: true,
            completed_at: new Date().toISOString(),
          })
          .eq("id", assignmentToRemove.id);

        if (error) throw error;

        toast({
          title: "Урок завершён ✓",
          description: "Материал перемещён в раздел 'Мои курсы' ученика",
        });
      }

      // Refresh assignments
      loadAssignments();
    } catch (error) {
      console.error("Error updating assignment:", error);
      toast({
        title: "Ошибка",
        description: "Не удалось обновить задание",
        variant: "destructive",
      });
    } finally {
      setAssignmentToRemove(null);
    }
  };

  const getAssignmentIcon = (type: string, gameType: string | null) => {
    if (type === "game") {
      return <Gamepad2 className="w-5 h-5 text-accent" />;
    }
    if (type === "lesson") {
      return <BookCheck className="w-5 h-5 text-secondary" />;
    }
    return <BookOpen className="w-5 h-5 text-primary" />;
  };

  const getAssignmentTypeLabel = (type: string, gameType: string | null) => {
    if (type === "game") {
      return gameType === "blaster" ? "Игра: Бластер" : "Игра: Сопоставление";
    }
    if (type === "lesson") {
      return "Урок";
    }
    return "Модуль";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Ученик не найден</p>
        <Button onClick={onBack} className="mt-4">
          Назад
        </Button>
      </div>
    );
  }

  const recommendations = analyticsService.generateRecommendations(student);
  const accuracyColor = student.accuracy >= 80 ? "text-green" : student.accuracy >= 60 ? "text-secondary" : "text-destructive";

  // Calculate weekly stats
  const weeklyXP = student.daily_activity.reduce((sum, a) => sum + a.xp_earned, 0);
  const weeklyExercises = student.daily_activity.reduce((sum, a) => sum + a.exercises_completed, 0);
  const weeklyWords = student.daily_activity.reduce((sum, a) => sum + a.words_learned, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 sm:gap-4">
        <Button variant="ghost" size="icon" onClick={onBack} className="h-9 w-9 sm:h-10 sm:w-10 shrink-0">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 bg-primary/10 rounded-2xl flex items-center justify-center shrink-0">
            <User className="w-6 h-6 sm:w-7 sm:h-7 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">{student.display_name}</h1>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary">Уровень {student.level}</Badge>
              {student.streak_days > 0 && (
                <span className="text-xs sm:text-sm text-muted-foreground">
                  🔥 {student.streak_days} дней подряд
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-primary/10 rounded-2xl p-3 sm:p-4"
        >
          <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-primary mb-1 sm:mb-2" />
          <p className="text-2xl sm:text-3xl font-bold text-primary">{student.xp}</p>
          <p className="text-xs sm:text-sm text-muted-foreground">Всего XP</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-secondary/20 rounded-2xl p-3 sm:p-4"
        >
          <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-secondary mb-1 sm:mb-2" />
          <p className="text-2xl sm:text-3xl font-bold">{student.words_learned}</p>
          <p className="text-xs sm:text-sm text-muted-foreground">Слов выучено</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-accent/20 rounded-2xl p-3 sm:p-4"
        >
          <Target className="w-5 h-5 sm:w-6 sm:h-6 text-accent mb-1 sm:mb-2" />
          <p className={`text-2xl sm:text-3xl font-bold ${accuracyColor}`}>{student.accuracy}%</p>
          <p className="text-xs sm:text-sm text-muted-foreground">Точность</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-green/20 rounded-2xl p-3 sm:p-4"
        >
          <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-green mb-1 sm:mb-2" />
          <p className="text-2xl sm:text-3xl font-bold">{student.total_answers}</p>
          <p className="text-xs sm:text-sm text-muted-foreground">Всего ответов</p>
        </motion.div>
      </div>

      {/* Assigned Materials */}
      {(() => {
        const activeAssignments = assignments.filter(a => !a.is_completed);
        const completedAssignments = assignments.filter(a => a.is_completed);
        
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5" />
                Назначенные материалы ({assignments.length})
              </CardTitle>
              <CardDescription>Активные задания и история</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Active */}
              {activeAssignments.length > 0 ? (
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-foreground">Активные</h4>
                  {activeAssignments.map((assignment) => (
                     <motion.div
                      key={assignment.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:p-4 bg-muted/50 rounded-xl border gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 sm:w-10 sm:h-10 bg-background rounded-xl flex items-center justify-center shrink-0">
                          {getAssignmentIcon(assignment.assignment_type, assignment.game_type)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm sm:text-base truncate">{assignment.title}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="text-xs">
                              {getAssignmentTypeLabel(assignment.assignment_type, assignment.game_type)}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {new Date(assignment.created_at).toLocaleDateString("ru-RU")}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-12 sm:ml-0">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1 text-xs sm:text-sm text-green hover:text-green hover:bg-green/10 h-8"
                          onClick={() => handleComplete(assignment)}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Завершить</span>
                          <span className="sm:hidden">✓</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1 text-xs sm:text-sm text-destructive hover:text-destructive hover:bg-destructive/10 h-8"
                          onClick={() => handleUnpin(assignment)}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Открепить</span>
                        </Button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4">
                  <ClipboardList className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Нет активных заданий</p>
                </div>
              )}

              {/* Completed history */}
              {completedAssignments.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-muted-foreground">История ({completedAssignments.length})</h4>
                  {completedAssignments.map((assignment) => (
                    <div
                      key={assignment.id}
                      className="flex items-center justify-between p-3 bg-green/5 rounded-xl border border-green/20 opacity-80"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-green/10 rounded-lg flex items-center justify-center">
                          <CheckCircle2 className="w-4 h-4 text-green" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{assignment.title}</p>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] text-green border-green/30">
                              Завершён
                            </Badge>
                            <span className="text-[10px] text-muted-foreground">
                              {assignment.completed_at
                                ? new Date(assignment.completed_at).toLocaleDateString("ru-RU")
                                : new Date(assignment.created_at).toLocaleDateString("ru-RU")}
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleUnpin(assignment)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })()}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* Weekly Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Активность за неделю
            </CardTitle>
            <CardDescription>Последние 7 дней занятий</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Weekly summary */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-primary/10 rounded-xl p-3">
                  <p className="text-xl font-bold text-primary">{weeklyXP}</p>
                  <p className="text-xs text-muted-foreground">XP</p>
                </div>
                <div className="bg-secondary/20 rounded-xl p-3">
                  <p className="text-xl font-bold">{weeklyExercises}</p>
                  <p className="text-xs text-muted-foreground">Упражнений</p>
                </div>
                <div className="bg-green/20 rounded-xl p-3">
                  <p className="text-xl font-bold text-green">{weeklyWords}</p>
                  <p className="text-xs text-muted-foreground">Новых слов</p>
                </div>
              </div>

              {/* Daily breakdown */}
              <div className="space-y-2">
                {student.daily_activity.length > 0 ? (
                  student.daily_activity.map((day) => {
                    const date = new Date(day.date);
                    const dayName = date.toLocaleDateString('ru-RU', { weekday: 'short' });
                    const hasActivity = day.exercises_completed > 0;
                    
                    return (
                      <div 
                        key={day.date} 
                        className={`flex items-center justify-between p-2 rounded-lg ${
                          hasActivity ? 'bg-green/10' : 'bg-muted/30'
                        }`}
                      >
                        <span className="text-sm font-medium capitalize">{dayName}</span>
                        <div className="flex items-center gap-3 text-sm">
                          <span className="text-muted-foreground">
                            {day.exercises_completed} упр.
                          </span>
                          <span className="font-bold text-primary">+{day.xp_earned} XP</span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-center text-muted-foreground py-4">
                    Нет данных за последнюю неделю
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weak Words */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Сложные слова
            </CardTitle>
            <CardDescription>Слова с наибольшим количеством ошибок</CardDescription>
          </CardHeader>
          <CardContent>
            {student.weak_words.length > 0 ? (
              <div className="space-y-3">
                {student.weak_words.map((word) => {
                  const total = word.correct_count + word.incorrect_count;
                  const errorRate = total > 0 ? Math.round((word.incorrect_count / total) * 100) : 0;
                  
                  return (
                    <div 
                      key={word.id}
                      className="flex items-center justify-between p-3 bg-destructive/5 rounded-xl border border-destructive/20"
                    >
                      <div>
                        <p className="font-bold">{word.word}</p>
                        <p className="text-sm text-muted-foreground">{word.translation}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-destructive">
                          {word.incorrect_count} ошибок
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {errorRate}% ошибок
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Award className="w-12 h-12 text-green mx-auto mb-2" />
                <p className="text-muted-foreground">
                  Нет проблемных слов! Отличная работа.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            AI Рекомендации
          </CardTitle>
          <CardDescription>Советы по улучшению обучения</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3">
            {recommendations.map((rec, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl"
              >
                <span className="text-lg">{rec.slice(0, 2)}</span>
                <p className="text-sm">{rec.slice(2)}</p>
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Accuracy Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Детальная статистика
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Правильных ответов</span>
                <span className="font-bold text-green">{student.correct_answers}</span>
              </div>
              <Progress 
                value={student.total_answers > 0 ? (student.correct_answers / student.total_answers) * 100 : 0} 
                className="h-3"
              />
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span>Неправильных ответов</span>
                <span className="font-bold text-destructive">{student.total_answers - student.correct_answers}</span>
              </div>
              <Progress 
                value={student.total_answers > 0 ? ((student.total_answers - student.correct_answers) / student.total_answers) * 100 : 0}
                className="h-3 [&>div]:bg-destructive"
              />
            </div>
            <div className="pt-4 border-t">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Уровень освоения</span>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <div
                      key={level}
                      className={`w-4 h-4 rounded ${
                        level <= student.level 
                          ? 'bg-primary' 
                          : 'bg-muted'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!assignmentToRemove} onOpenChange={() => setAssignmentToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {removeAction === "unpin" ? "Открепить материал?" : "Завершить урок?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {removeAction === "unpin" 
                ? "Задание будет удалено из панели ученика. Это действие нельзя отменить."
                : "Материал будет перемещён в раздел 'Мои курсы' ученика как завершённый."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRemove}
              className={removeAction === "unpin" ? "bg-destructive hover:bg-destructive/90" : "bg-green hover:bg-green/90"}
            >
              {removeAction === "unpin" ? "Открепить" : "Завершить"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
