import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Home, GraduationCap, Settings, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { StudentsList } from "@/components/supervisor/StudentsList";

import { TeacherStats } from "@/components/supervisor/TeacherStats";
import { StudentDetailView } from "@/components/supervisor/StudentDetailView";
import { ViewSwitcher } from "@/components/dashboard/ViewSwitcher";
import mascotKids from "@/assets/characters/mascot-kids.webp";
import { AvatarUploader } from "@/components/AvatarUploader";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";

interface ChildProfile {
  id: string;
  display_name: string;
  xp: number;
  level: number;
  streak_days: number;
  avatar_url: string | null;
  learning_language?: string | null;
}

interface Relationship {
  id: string;
  child_user_id: string;
  relationship_type: string;
  profile: ChildProfile | null;
}

// Floating letters for background
const floatingLetters = [
  { text: "📊", position: "top-[10%] left-[5%]", size: "2rem", floatY: -12, duration: 5 },
  { text: "📚", position: "top-[20%] right-[8%]", size: "1.8rem", floatY: 10, duration: 6 },
  { text: "👨‍🏫", position: "bottom-[30%] left-[3%]", size: "1.5rem", floatY: -8, duration: 7 },
  { text: "🎓", position: "bottom-[20%] right-[5%]", size: "1.6rem", floatY: 12, duration: 5.5 },
  { text: "✏️", position: "top-[50%] right-[12%]", size: "1.5rem", floatY: -10, duration: 6.5 },
];

const Supervisor = () => {
  const navigate = useNavigate();
  const { user, signOut, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("students");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [profile, setProfile] = useState<{ display_name: string; avatar_url?: string | null } | null>(null);
  
  // Data states
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [courseCount, setCourseCount] = useState(0);
  const [lessonCount, setLessonCount] = useState(0);
  const [wordCount, setWordCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      // Загружаем всё параллельно, чтобы панель отрисовалась единовременно
      void Promise.all([loadRelationships(), loadStats(), loadProfile()]);
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    if (data) setProfile(data);
  };

  const loadRelationships = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from("user_relationships")
        .select("*")
        .eq("parent_user_id", user.id);

      if (error) throw error;

      const rels = data || [];
      const childIds = rels.map((r) => r.child_user_id);

      let profilesById: Record<string, ChildProfile> = {};
      if (childIds.length > 0) {
        // Один запрос вместо N запросов по каждому ученику
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, display_name, xp, level, streak_days, avatar_url, learning_language")
          .in("id", childIds);

        for (const p of profilesData || []) {
          profilesById[p.id] = p as ChildProfile;
        }
      }

      setRelationships(
        rels.map((rel) => ({ ...rel, profile: profilesById[rel.child_user_id] ?? null }))
      );
    } catch (error) {
      console.error("Error loading relationships:", error);
    }
  };

  const loadStats = async () => {
    if (!user) return;

    try {
      // Count modules (not courses)
      const { count: modulesCount } = await supabase
        .from("modules")
        .select("*", { count: "exact", head: true })
        .eq("owner_id", user.id);

      const { data: userModules } = await supabase
        .from("modules")
        .select("id")
        .eq("owner_id", user.id);

      const moduleIds = (userModules || []).map(m => m.id);

      let lessons = 0;
      let words = 0;

      if (moduleIds.length > 0) {
        const { count: lessonTotal } = await supabase
          .from("lessons")
          .select("*", { count: "exact", head: true })
          .in("module_id", moduleIds);

        const { count: wordTotal } = await supabase
          .from("words")
          .select("*", { count: "exact", head: true })
          .in("module_id", moduleIds);

        lessons = lessonTotal || 0;
        words = wordTotal || 0;
      }

      setCourseCount(modulesCount || 0);
      setLessonCount(lessons);
      setWordCount(words);
    } catch (error) {
      console.error("Error loading stats:", error);
    }
  };

  const handleViewStudentDetails = (studentId: string) => {
    setSelectedStudentId(studentId);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-12 h-12 border-4 border-white border-t-transparent rounded-full"
        />
      </div>
    );
  }

  // Show student detail view if selected
  if (selectedStudentId) {
    return (
      <StudentDetailView
        studentId={selectedStudentId}
        onBack={() => setSelectedStudentId(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-primary overflow-hidden relative">
      {/* Floating elements background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {floatingLetters.map((item, index) => (
          <motion.div
            key={index}
            animate={{ 
              opacity: [0.3, 0.5, 0.3],
              y: [0, item.floatY, 0],
            }}
            transition={{ duration: item.duration, repeat: Infinity }}
            className={`absolute ${item.position} select-none`}
            style={{ fontSize: item.size }}
          >
            {item.text}
          </motion.div>
        ))}
        
        <motion.div 
          animate={{ y: [0, -15, 0] }}
          transition={{ duration: 5, repeat: Infinity }}
          className="absolute top-20 right-[10%] w-16 h-16 bg-secondary rounded-full shadow-lg opacity-30"
        />
        <motion.div 
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute bottom-32 left-[8%] w-12 h-12 bg-accent rounded-2xl shadow-lg rotate-12 opacity-30"
        />
      </div>

      {/* Header */}
      <header className="relative z-10 px-4 sm:px-6 py-3 sm:py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-1 sm:gap-1 min-w-0">
            <img src={tolkLogo.url} alt="ТОЛКЪ логотип" className="h-[51px] w-[51px] sm:h-[63px] sm:w-[63px] object-contain shrink-0" />
            <span className="text-2xl sm:text-3xl font-normal text-white font-some-time-later tracking-[0.05em]">ТОЛКЪ</span>
            <span className="hidden sm:flex ml-2 px-3 py-1 bg-white/20 rounded-full text-sm text-white items-center gap-1">
              <GraduationCap className="w-4 h-4" />
              Панель управления
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4" />

        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 px-3 sm:px-6 py-4 sm:py-8 pb-24">
        <div className="max-w-6xl mx-auto">
          {/* Welcome section */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col sm:flex-row items-center sm:items-center gap-4 sm:gap-6 mb-6 sm:mb-8"
          >
            {user && (
              <AvatarUploader
                userId={user.id}
                avatarUrl={(profile as any)?.avatar_url ?? null}
                onChange={(url) => setProfile((p) => ({ ...(p || { display_name: "" }), avatar_url: url } as any))}
                className="h-28 w-28 sm:h-44 sm:w-44"
              />
            )}
            <div className="text-center sm:text-left">
              <h1 className="text-2xl sm:text-4xl font-black text-white mb-1 sm:mb-2">
                Панель управления 📊
              </h1>
              <p className="text-sm sm:text-lg text-white/80">
                Управляйте курсами и следите за прогрессом учеников, {profile?.display_name || "Учитель"}!
              </p>
            </div>
          </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-6 sm:mb-8"
          >
            <TeacherStats 
              courseCount={courseCount}
              studentCount={relationships.length}
              lessonCount={lessonCount}
              wordCount={wordCount}
            />
          </motion.div>

          {/* Main Tabs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-card rounded-2xl sm:rounded-3xl p-3 sm:p-6 shadow-xl"
          >
            <StudentsList 
              relationships={relationships}
              userId={user?.id}
              onRelationshipsChange={loadRelationships}
              onViewStudentDetails={handleViewStudentDetails}
            />
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Supervisor;
