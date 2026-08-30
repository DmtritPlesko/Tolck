import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Home, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { t } from "@/lib/i18n";
import { SEO } from "@/components/SEO";

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const query = new URLSearchParams(window.location.search);
    const isRecovery = hash.get("type") === "recovery" || query.get("type") === "recovery";

    supabase.auth.getSession().then(({ data }) => {
      if (isRecovery || data.session) {
        setIsReady(true);
        return;
      }

      toast({
        title: t("error"),
        description: t("recoveryLinkInvalid"),
        variant: "destructive",
      });
      navigate("/auth", { replace: true });
    });
  }, [navigate, toast]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (password.length < 8) {
      toast({ title: t("minChars"), variant: "destructive" });
      return;
    }

    if (password !== confirmPassword) {
      toast({ title: t("passwordsMismatch"), variant: "destructive" });
      return;
    }

    setIsSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setIsSaving(false);

    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
      return;
    }

    await supabase.auth.signOut();
    toast({ title: t("passwordChanged"), description: t("passwordUpdatedLogin") });
    navigate("/auth", { replace: true });
  };

  if (!isReady) {
    return (
      <div className="min-h-screen bg-primary flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary-foreground" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-primary flex items-center justify-center p-6">
      <SEO title="Сброс пароля — ТОЛКЪ" description="Задайте новый пароль для аккаунта ТОЛКЪ." path="/reset-password" />
      <section className="w-full max-w-md rounded-3xl bg-card text-card-foreground shadow-2xl p-8">
        <div className="text-center mb-6">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <Lock className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">{t("resetPasswordTitle")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("resetPasswordSubtitle")}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-password" className="text-foreground font-semibold">
              {t("newPassword")}
            </Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              maxLength={128}
              className="h-12 rounded-2xl border-2 border-muted text-lg"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirm-password" className="text-foreground font-semibold">
              {t("repeatPassword")}
            </Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              minLength={8}
              maxLength={128}
              className="h-12 rounded-2xl border-2 border-muted text-lg"
            />
          </div>

          <Button type="submit" disabled={isSaving} className="w-full h-12 rounded-2xl font-bold text-lg gap-2">
            {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <>{t("saveNewPassword")}<ArrowRight className="w-5 h-5" /></>}
          </Button>
        </form>

        <button onClick={() => navigate("/auth")} className="mt-6 text-primary hover:underline transition-colors flex items-center gap-2 mx-auto font-semibold">
          <Home className="w-4 h-4" />
          {t("login")}
        </button>
      </section>
    </main>
  );
};

export default ResetPassword;