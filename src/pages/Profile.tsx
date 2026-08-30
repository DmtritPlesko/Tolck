import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, Settings, User, Zap, Target, BookOpen, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { SEO } from "@/components/SEO";

const ONBOARDING_TEST_EMAILS = ["operjgfp@gmail.com"];

const Profile = () => {
  const { user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle().then(({ data }) => {
        if (data) setProfile(data);
      });
    }
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  if (loading) return null;

  return (
    <div className="min-h-screen bg-primary pb-20">
      <SEO title="Профиль — ТОЛКЪ" description="Ваш профиль на платформе ТОЛКЪ." path="/profile" noindex />
      <header className="px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 rounded-full" onClick={() => navigate("/dashboard")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-lg font-bold text-white">Профиль</h1>
      </header>

      <div className="px-4 max-w-lg mx-auto space-y-4">
        {/* Avatar + Name */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-3xl p-6 shadow-xl text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
            <User className="w-10 h-10 text-primary" />
          </div>
          <h2 className="text-xl font-bold text-foreground">{profile?.display_name || "Пользователь"}</h2>
          <p className="text-sm text-muted-foreground">Уровень {profile?.level || 1}</p>
        </motion.div>

        {/* Stats */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-card rounded-3xl p-5 shadow-xl">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <Zap className="w-5 h-5 text-secondary mx-auto mb-1" />
              <div className="text-lg font-bold text-foreground">{profile?.xp || 0}</div>
              <div className="text-xs text-muted-foreground">XP</div>
            </div>
            <div>
              <Target className="w-5 h-5 text-accent mx-auto mb-1" />
              <div className="text-lg font-bold text-foreground">{profile?.streak_days || 0}</div>
              <div className="text-xs text-muted-foreground">Streak</div>
            </div>
            <div>
              <BookOpen className="w-5 h-5 text-primary mx-auto mb-1" />
              <div className="text-lg font-bold text-foreground">{profile?.level || 1}</div>
              <div className="text-xs text-muted-foreground">Уровень</div>
            </div>
          </div>
        </motion.div>

        {/* Actions */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="space-y-3">
          {ONBOARDING_TEST_EMAILS.includes((user?.email || "").toLowerCase()) && (
            <Button variant="outline" className="w-full justify-start rounded-2xl h-12 bg-card" onClick={() => navigate("/dashboard?onboarding=1")}>
              <Sparkles className="w-5 h-5 mr-3" /> Запустить онбординг
            </Button>
          )}
          <Button variant="outline" className="w-full justify-start rounded-2xl h-12 bg-card" onClick={() => navigate("/settings")}>
            <Settings className="w-5 h-5 mr-3" /> Настройки
          </Button>
          <Button variant="outline" className="w-full justify-start rounded-2xl h-12 bg-card text-destructive hover:text-destructive" onClick={handleSignOut}>
            <LogOut className="w-5 h-5 mr-3" /> Выйти
          </Button>
        </motion.div>

      </div>
    </div>
  );
};

export default Profile;
