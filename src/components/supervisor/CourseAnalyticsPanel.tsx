import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  BookOpen, TrendingUp, AlertTriangle, Users,
  Loader2, BarChart3, Target
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { analyticsService, ModuleAnalytics } from "@/services/analyticsService";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface CourseAnalyticsPanelProps {
  userId: string;
}

export function CourseAnalyticsPanel({ userId }: CourseAnalyticsPanelProps) {
  const [modules, setModules] = useState<ModuleAnalytics[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadModuleAnalytics();
  }, [userId]);

  const loadModuleAnalytics = async () => {
    setIsLoading(true);
    try {
      const data = await analyticsService.getModuleAnalytics(userId);
      setModules(data);
    } catch (error) {
      console.error("Error loading module analytics:", error);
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

  if (modules.length === 0) {
    return (
      <div className="bg-muted/50 rounded-2xl p-8 text-center">
        <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-bold mb-2">Нет данных о модулях</h3>
        <p className="text-muted-foreground">
          Создайте модули и добавьте слова для аналитики
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
        <BarChart3 className="w-6 h-6" />
        Аналитика по модулям
      </h2>

      <div className="grid gap-6">
        {modules.map((module, index) => (
          <motion.div
            key={module.module_id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-primary" />
                      {module.module_title}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-4 mt-2">
                      <span className="flex items-center gap-1">
                        <Target className="w-4 h-4" />
                        {module.total_words} слов
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {module.students_count} учеников
                      </span>
                    </CardDescription>
                  </div>
                  <Badge 
                    variant={module.completion_rate >= 70 ? "default" : "secondary"}
                    className="text-sm"
                  >
                    {module.completion_rate}% пройдено
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Прогресс освоения</span>
                        <span className="font-bold">{module.completion_rate}%</span>
                      </div>
                      <Progress value={module.completion_rate} className="h-2" />
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Средний уровень</span>
                        <span className="font-bold">{module.average_mastery}/7</span>
                      </div>
                      <Progress value={(module.average_mastery / 7) * 100} className="h-2" />
                    </div>
                  </div>

                  {module.difficult_words.length > 0 && (
                    <div className="pt-4 border-t">
                      <div className="flex items-center gap-2 mb-3">
                        <AlertTriangle className="w-4 h-4 text-destructive" />
                        <span className="text-sm font-medium">Проблемные слова</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {module.difficult_words.map((word) => (
                          <div
                            key={word.word_id}
                            className="flex items-center justify-between p-2 bg-destructive/5 rounded-lg border border-destructive/20"
                          >
                            <div className="truncate">
                              <p className="font-medium text-sm truncate">{word.word}</p>
                              <p className="text-xs text-muted-foreground truncate">{word.translation}</p>
                            </div>
                            <Badge variant="destructive" className="text-xs ml-2 shrink-0">
                              {word.error_rate}%
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {module.difficult_words.length === 0 && module.total_words > 0 && (
                    <div className="pt-4 border-t">
                      <div className="flex items-center gap-2 text-green">
                        <TrendingUp className="w-4 h-4" />
                        <span className="text-sm">Все слова осваиваются хорошо!</span>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
