import { motion } from "framer-motion";
import { BookOpen, ChevronRight, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Course {
  id: string;
  title: string;
  difficulty: string | null;
  wordCount: number;
}

interface CourseSelectorProps {
  courses: Course[];
  isLoading: boolean;
  onSelectCourse: (courseId: string) => void;
}

const difficultyColors: Record<string, string> = {
  A1: "bg-green-500",
  A2: "bg-lime-500",
  B1: "bg-yellow-500",
  B2: "bg-orange-500",
  C1: "bg-red-500",
  C2: "bg-purple-500",
};

export const CourseSelector = ({
  courses,
  isLoading,
  onSelectCourse,
}: CourseSelectorProps) => {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-12"
      >
        <BookOpen className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-xl font-bold mb-2">Нет курсов для игры</h3>
        <p className="text-muted-foreground">
          Создай курс со словами, чтобы начать играть!
        </p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      <h3 className="text-xl font-bold mb-4">Выбери курс для игры</h3>
      {courses.map((course, index) => (
        <motion.button
          key={course.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
          whileHover={{ scale: 1.02, x: 5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onSelectCourse(course.id)}
          className="w-full p-4 card-kid flex items-center justify-between group"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <div className="text-left">
              <h4 className="font-bold text-lg">{course.title}</h4>
              <p className="text-sm text-muted-foreground">
                {course.wordCount} слов
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <Badge
              className={cn(
                "text-white border-0",
                difficultyColors[course.difficulty || "A1"]
              )}
            >
              {course.difficulty || "A1"}
            </Badge>
            <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
          </div>
        </motion.button>
      ))}
    </div>
  );
};
