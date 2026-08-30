import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Users, TrendingUp, Target, BookOpen, Award,
  AlertTriangle, ChevronRight, BarChart3, Brain,
  Calendar, Zap, Loader2, RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { analyticsService, StudentStats } from "@/services/analyticsService";

interface StudentAnalyticsCardProps {
  student: StudentStats;
  onViewDetails: (studentId: string) => void;
}

function StudentAnalyticsCard({ student, onViewDetails }: StudentAnalyticsCardProps) {
  const recommendations = analyticsService.generateRecommendations(student);
  const isActive = student.streak_days > 0;
  const accuracyColor = student.accuracy >= 80 ? "text-green" : student.accuracy >= 60 ? "text-secondary" : "text-destructive";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-2xl p-5 shadow-lg border hover:shadow-xl transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
            isActive ? "bg-green/20" : "bg-muted"
          }`}>
            <Users className={`w-6 h-6 ${isActive ? "text-green" : "text-muted-foreground"}`} />
          </div>
          <div>
            <h3 className="font-bold text-foreground">{student.display_name}</h3>
            <div className="flex items-center gap-2 text-sm">
              <Badge variant="secondary" className="text-xs">
                Уровень {student.level}
              </Badge>
              {student.streak_days > 0 && (
                <span className="text-xs text-muted-foreground">
                  🔥 {student.streak_days} дн.
                </span>
              )}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onViewDetails(student.id)}
        >
          <ChevronRight className="w-5 h-5" />
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <div className="bg-primary/10 rounded-xl p-2 text-center">
          <Zap className="w-4 h-4 text-primary mx-auto mb-1" />
          <p className="text-lg font-bold text-primary">{student.xp}</p>
          <p className="text-[10px] text-muted-foreground">XP</p>
        </div>
        <div className="bg-secondary/20 rounded-xl p-2 text-center">
          <BookOpen className="w-4 h-4 text-secondary mx-auto mb-1" />
          <p className="text-lg font-bold">{student.words_learned}</p>
          <p className="text-[10px] text-muted-foreground">Слов</p>
        </div>
        <div className="bg-accent/20 rounded-xl p-2 text-center">
          <Target className="w-4 h-4 text-accent mx-auto mb-1" />
          <p className={`text-lg font-bold ${accuracyColor}`}>{student.accuracy}%</p>
          <p className="text-[10px] text-muted-foreground">Точность</p>
        </div>
        <div className="bg-green/20 rounded-xl p-2 text-center">
          <BarChart3 className="w-4 h-4 text-green mx-auto mb-1" />
          <p className="text-lg font-bold">{student.total_answers}</p>
          <p className="text-[10px] text-muted-foreground">Ответов</p>
        </div>
      </div>

      {/* Accuracy Progress */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-1">
          <span className="text-muted-foreground">Точность ответов</span>
          <span className={`font-bold ${accuracyColor}`}>{student.accuracy}%</span>
        </div>
        <Progress 
          value={student.accuracy} 
          className="h-2"
        />
      </div>

      {/* Weak Words */}
      {student.weak_words.length > 0 && (
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            <span className="text-sm font-medium">Сложные слова</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {student.weak_words.slice(0, 3).map((word) => (
              <Badge 
                key={word.id} 
                variant="outline" 
                className="text-xs bg-destructive/10 text-destructive border-destructive/30"
              >
                {word.word} ({word.incorrect_count} ошибок)
              </Badge>
            ))}
            {student.weak_words.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{student.weak_words.length - 3}
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* Recommendations */}
      <div className="bg-muted/50 rounded-xl p-3">
        <div className="flex items-center gap-2 mb-2">
          <Brain className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Рекомендации</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {recommendations[0]}
        </p>
      </div>
    </motion.div>
  );
}

interface StudentsAnalyticsProps {
  userId: string;
  onViewStudentDetails: (studentId: string) => void;
}

export function StudentsAnalytics({ userId, onViewStudentDetails }: StudentsAnalyticsProps) {
  const [students, setStudents] = useState<StudentStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStudentStats();
  }, [userId]);

  const loadStudentStats = async () => {
    setIsLoading(true);
    try {
      const stats = await analyticsService.getStudentStats(userId);
      setStudents(stats);
    } catch (error) {
      console.error("Error loading student stats:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="bg-muted/50 rounded-2xl p-8 text-center">
        <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-bold mb-2">Нет данных об учениках</h3>
        <p className="text-muted-foreground">
          Добавьте учеников, чтобы видеть их статистику
        </p>
      </div>
    );
  }

  // Calculate summary stats
  const avgAccuracy = Math.round(
    students.reduce((sum, s) => sum + s.accuracy, 0) / students.length
  );
  const totalXP = students.reduce((sum, s) => sum + s.xp, 0);
  const activeStudents = students.filter(s => s.streak_days > 0).length;
  const totalWordsLearned = students.reduce((sum, s) => sum + s.words_learned, 0);

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-primary/10 rounded-2xl p-4"
        >
          <Users className="w-6 h-6 text-primary mb-2" />
          <p className="text-2xl font-bold text-primary">{students.length}</p>
          <p className="text-sm text-muted-foreground">Всего учеников</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-green/20 rounded-2xl p-4"
        >
          <TrendingUp className="w-6 h-6 text-green mb-2" />
          <p className="text-2xl font-bold text-green">{activeStudents}</p>
          <p className="text-sm text-muted-foreground">Активных сегодня</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-secondary/20 rounded-2xl p-4"
        >
          <Target className="w-6 h-6 text-secondary mb-2" />
          <p className="text-2xl font-bold">{avgAccuracy}%</p>
          <p className="text-sm text-muted-foreground">Средняя точность</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-accent/20 rounded-2xl p-4"
        >
          <BookOpen className="w-6 h-6 text-accent mb-2" />
          <p className="text-2xl font-bold">{totalWordsLearned}</p>
          <p className="text-sm text-muted-foreground">Слов выучено</p>
        </motion.div>
      </div>


      {/* Students Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AnimatePresence>
          {students.map((student) => (
            <StudentAnalyticsCard
              key={student.id}
              student={student}
              onViewDetails={onViewStudentDetails}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
