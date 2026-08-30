import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Users, GraduationCap, ChevronRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n";

interface TeacherInfo {
  id: string;
  display_name: string;
  relationship_type: string;
}

interface MyTeachersProps {
  userId: string;
  compact?: boolean;
}

export function MyTeachers({ userId, compact }: MyTeachersProps) {
  const [teachers, setTeachers] = useState<TeacherInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchTeachers();
  }, [userId]);

  const fetchTeachers = async () => {
    try {
      // Get relationships where current user is the child
      const { data: relationships, error } = await supabase
        .from("user_relationships")
        .select("parent_user_id, relationship_type")
        .eq("child_user_id", userId);

      if (error) throw error;

      if (!relationships || relationships.length === 0) {
        setTeachers([]);
        return;
      }

      // Fetch teacher profiles
      const teacherIds = relationships.map(r => r.parent_user_id);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", teacherIds);

      const teacherList = relationships.map(rel => {
        const profile = profiles?.find(p => p.id === rel.parent_user_id);
        return {
          id: rel.parent_user_id,
          display_name: profile?.display_name || "Преподаватель",
          relationship_type: rel.relationship_type,
        };
      });

      setTeachers(teacherList);
    } catch (error) {
      console.error("Error fetching teachers:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return null;
  }

  if (teachers.length === 0) {
    return null;
  }

  if (compact) {
    const first = teachers[0];
    return (
      <div className="hidden sm:flex items-start gap-1.5 ml-2 px-2.5 py-1 bg-white/20 rounded-xl text-xs text-white leading-tight">
        <GraduationCap className="w-3.5 h-3.5 text-white/80 mt-0.5 shrink-0" />
        <div className="flex flex-col min-w-0">
          <span className="text-[9px] uppercase tracking-wider text-white/80">Преподаватель</span>
          <span className="truncate max-w-[120px] font-medium">{first.display_name}</span>
          {teachers.length > 1 && (
            <span className="text-white/60 text-[10px]">+{teachers.length - 1}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/20 mb-6"
    >
      <h3 className="text-white font-bold mb-3 flex items-center gap-2">
        <GraduationCap className="w-5 h-5" />
        {t("myTeachers")}
      </h3>
      <div className="flex flex-wrap gap-3">
        {teachers.map((teacher) => (
          <div
            key={teacher.id}
            className="flex items-center gap-3 bg-white/10 rounded-xl px-4 py-2"
          >
            <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
              <Users className="w-4 h-4 text-secondary-foreground" />
            </div>
            <div>
              <p className="text-white font-medium text-sm">{teacher.display_name}</p>
              <Badge variant="outline" className="text-white/60 border-white/20 text-xs">
                {teacher.relationship_type === "parent" ? t("parent") : t("teacher")}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
