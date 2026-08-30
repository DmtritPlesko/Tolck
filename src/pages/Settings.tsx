import { useEffect, useState, useRef } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Camera, User, Lock, Target, Bell, Globe, Users,
  Check, Loader2, Eye, EyeOff
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getPlatformLanguage, setPlatformLanguage, LANG_LABELS, type PlatformLang } from "@/lib/platformLanguage";
import { t } from "@/lib/i18n";
import { useAuth } from "@/hooks/useAuth";
import { SEO } from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const XP_OPTIONS = [30, 50, 100, 150, 200];

const Settings = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<any>(null);
  const [role, setRole] = useState<string>("student");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [savingName, setSavingName] = useState(false);

  // Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Daily goal
  const [dailyXpTarget, setDailyXpTarget] = useState(50);
  const [savingGoal, setSavingGoal] = useState(false);

  // Notifications (localStorage)
  const [remindersEnabled, setRemindersEnabled] = useState(() => {
    return localStorage.getItem("tolk_reminders") !== "false";
  });

  // Language
  const [uiLanguage, setUiLanguage] = useState<PlatformLang>(getPlatformLanguage);

  const [savingRole, setSavingRole] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate("/auth");
  }, [user, loading, navigate]);

  // Fetch profile and role
  useEffect(() => {
    if (!user) return;

    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setProfile(data);
        setDisplayName(data.display_name || "");
        setAvatarUrl(data.avatar_url);
        const profileGoal = (data as { daily_xp_goal?: number }).daily_xp_goal;
        if (typeof profileGoal === "number") setDailyXpTarget(profileGoal);
      }
    });

    supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data?.role) setRole(data.role);
    });

    const today = new Date().toISOString().split("T")[0];
    supabase.from("daily_goals").select("target_xp").eq("user_id", user.id).eq("date", today).maybeSingle().then(({ data }) => {
      if (data) setDailyXpTarget(data.target_xp);
    });
  }, [user]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 2 * 1024 * 1024) {
      toast({ title: t("fileTooLarge"), description: t("maxSize"), variant: "destructive" });
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop();
    const filePath = `${user.id}/avatar.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      toast({ title: t("uploadError"), description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const urlWithCacheBust = `${publicUrl}?t=${Date.now()}`;

    await supabase.from("profiles").update({ avatar_url: urlWithCacheBust }).eq("id", user.id);
    setAvatarUrl(urlWithCacheBust);
    setUploading(false);
    toast({ title: t("avatarUpdated") });
  };

  const handleSaveName = async () => {
    if (!user || !displayName.trim() || displayName.trim().length > 50) {
      toast({ title: t("nameLength"), variant: "destructive" });
      return;
    }
    setSavingName(true);
    await supabase.from("profiles").update({ display_name: displayName.trim() }).eq("id", user.id);
    setSavingName(false);
    toast({ title: t("nameUpdated") });
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      toast({ title: t("minChars"), variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: t("passwordsMismatch"), variant: "destructive" });
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: t("passwordChanged") });
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  const handleSaveDailyGoal = async () => {
    if (!user) return;
    setSavingGoal(true);
    const today = new Date().toISOString().split("T")[0];
    // Persist the preferred goal on the profile so it applies to every new
    // day, and update today's row so it takes effect immediately.
    const [goalRes, profileRes] = await Promise.all([
      supabase
        .from("daily_goals")
        .upsert({ user_id: user.id, date: today, target_xp: dailyXpTarget }, { onConflict: "user_id,date" }),
      supabase.from("profiles").update({ daily_xp_goal: dailyXpTarget }).eq("id", user.id),
    ]);
    setSavingGoal(false);
    const error = goalRes.error || profileRes.error;
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: t("dailyGoalUpdated") });
    }
  };

  const handleToggleReminders = (val: boolean) => {
    setRemindersEnabled(val);
    localStorage.setItem("tolk_reminders", val ? "true" : "false");
    toast({ title: val ? t("remindersOn") : t("remindersOff") });
  };

  const handleLanguageChange = (lang: string) => {
    const platformLang = lang as PlatformLang;
    setUiLanguage(platformLang);
    setPlatformLanguage(platformLang);
    toast({ title: t("languageUpdated"), description: t("languageUpdatedDesc") });
    // Force re-render of the whole page to apply translations
    setTimeout(() => window.location.reload(), 500);
  };

  const handleRoleChange = async (newRole: string) => {
    if (!user || newRole === role) return;
    setSavingRole(true);
    const { error } = await supabase.rpc("set_initial_role", {
      _user_id: user.id,
      _role: newRole as "student" | "teacher" | "parent",
    });
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      setRole(newRole);
      toast({ title: t("roleUpdated") });
    }
    setSavingRole(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primary">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  if (!user) return null;

  const sectionClass = "bg-card rounded-3xl p-5 shadow-xl space-y-4";

  return (
    <div className="min-h-screen bg-primary pb-24">
      <SEO title="Настройки — ТОЛКЪ" description="Управление профилем, языком интерфейса и уведомлениями." path="/settings" noindex />
      <header className="px-4 py-3 flex items-center gap-3 sticky top-0 z-10 bg-primary/95 backdrop-blur-sm">
        <Button
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/10 rounded-full"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-lg font-bold text-white">{t("settings")}</h1>
      </header>

      <div className="px-4 max-w-lg mx-auto space-y-4">
        {/* Avatar & Name */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={sectionClass}>
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-8 h-8 text-primary" />
                )}
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 w-7 h-7 bg-secondary rounded-full flex items-center justify-center shadow-md"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 text-secondary-foreground animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-secondary-foreground" />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </div>
            <div className="flex-1 space-y-2">
              <Label className="text-xs text-muted-foreground">{t("displayName")}</Label>
              <div className="flex gap-2">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                  className="rounded-xl"
                />
                <Button
                  size="icon"
                  onClick={handleSaveName}
                  disabled={savingName || displayName === profile?.display_name}
                  className="rounded-xl shrink-0"
                >
                  {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Password */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className={sectionClass}>
          <div className="flex items-center gap-2 mb-1">
            <Lock className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">{t("changePassword")}</span>
          </div>
          <div className="space-y-3">
            <div className="relative">
              <Input
                type={showNewPass ? "text" : "password"}
                placeholder={t("newPassword")}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded-xl pr-10"
                maxLength={128}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowNewPass(!showNewPass)}
              >
                {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <Input
              type="password"
              placeholder={t("repeatPassword")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="rounded-xl"
              maxLength={128}
            />
            <Button
              onClick={handleChangePassword}
              disabled={savingPassword || !newPassword || !confirmPassword}
              className="w-full rounded-xl"
              variant="outline"
            >
              {savingPassword ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {t("changePasswordBtn")}
            </Button>
          </div>
        </motion.div>

        {/* Daily XP Goal */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={sectionClass}>
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">{t("dailyGoal")}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {XP_OPTIONS.map((xp) => (
              <button
                key={xp}
                onClick={() => setDailyXpTarget(xp)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  dailyXpTarget === xp
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {xp} XP
              </button>
            ))}
          </div>
          <Button
            onClick={handleSaveDailyGoal}
            disabled={savingGoal}
            variant="outline"
            className="w-full rounded-xl"
          >
            {savingGoal ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {t("saveGoal")}
          </Button>
        </motion.div>

        {/* Notifications */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className={sectionClass}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">{t("learningReminders")}</span>
            </div>
            <Switch checked={remindersEnabled} onCheckedChange={handleToggleReminders} />
          </div>
        </motion.div>

        {/* UI Language */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={sectionClass}>
          <div className="flex items-center gap-2 mb-1">
            <Globe className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">{t("interfaceLanguage")}</span>
          </div>
          <Select value={uiLanguage} onValueChange={handleLanguageChange}>
            <SelectTrigger className="rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ru">Русский</SelectItem>
              <SelectItem value="en">Английский</SelectItem>
              <SelectItem value="uk">Українська</SelectItem>
            </SelectContent>
          </Select>
        </motion.div>

        {/* Role */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className={sectionClass}>
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">{t("profileType")}</span>
          </div>
          <Select value={role} onValueChange={handleRoleChange} disabled={savingRole}>
            <SelectTrigger className="rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="student">{t("student")}</SelectItem>
              <SelectItem value="teacher">{t("teacher")}</SelectItem>
              <SelectItem value="parent">{t("parent")}</SelectItem>
            </SelectContent>
          </Select>
          {savingRole && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-3 h-3 animate-spin" /> {t("saving")}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Settings;
