import { motion } from "framer-motion";
import { BookOpen, Users, FileText, Award } from "lucide-react";

interface TeacherStatsProps {
  courseCount: number;
  studentCount: number;
  lessonCount: number;
  wordCount: number;
}

export function TeacherStats({ courseCount, studentCount, lessonCount, wordCount }: TeacherStatsProps) {
  const stats = [
    {
      label: "Курсов",
      value: courseCount,
      icon: BookOpen,
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Учеников",
      value: studentCount,
      icon: Users,
      color: "bg-secondary/20 text-secondary",
    },
    {
      label: "Уроков",
      value: lessonCount,
      icon: FileText,
      color: "bg-accent/20 text-accent",
    },
    {
      label: "Слов",
      value: wordCount,
      icon: Award,
      color: "bg-green/20 text-green",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
          className="bg-card rounded-2xl p-3 sm:p-5 shadow-lg border"
        >
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl ${stat.color} flex items-center justify-center mb-2 sm:mb-3`}>
            <stat.icon className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-foreground">{stat.value}</p>
          <p className="text-xs sm:text-sm text-muted-foreground">{stat.label}</p>
        </motion.div>
      ))}
    </div>
  );
}
