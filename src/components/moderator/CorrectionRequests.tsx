import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Loader2, MessageSquareWarning, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface CorrectionRow {
  id: string;
  original_text: string;
  corrected_text: string;
  user_comment: string | null;
  exercise_type: string | null;
  processed: boolean;
  created_at: string;
  language_profile_id: string | null;
  language_profiles: {
    language_name: string | null;
    language_code: string | null;
    dialect_label: string | null;
  } | null;
}

export function CorrectionRequests() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [rows, setRows] = useState<CorrectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showProcessed, setShowProcessed] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("user_corrections")
      .select(
        "id, original_text, corrected_text, user_comment, exercise_type, processed, created_at, language_profile_id, language_profiles(language_name, language_code, dialect_label)"
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      toast({
        title: "Не удалось загрузить правки",
        description: error.message,
        variant: "destructive",
      });
    }
    setRows((data as unknown as CorrectionRow[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markProcessed = async (id: string, processed: boolean) => {
    setBusyId(id);
    const { error } = await supabase
      .from("user_corrections")
      .update({ processed })
      .eq("id", id);
    setBusyId(null);
    if (error) {
      toast({ title: "Ошибка", description: error.message, variant: "destructive" });
      return;
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, processed } : r)));
  };

  const visible = showProcessed ? rows : rows.filter((r) => !r.processed);
  const pendingCount = rows.filter((r) => !r.processed).length;

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <MessageSquareWarning className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-foreground">
              Правки от преподавателей
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Все запросы по всем языкам. В ожидании: {pendingCount}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowProcessed((v) => !v)}>
            {showProcessed ? "Только новые" : "Показать обработанные"}
          </Button>
          <Button variant="ghost" size="sm" onClick={load}>
            Обновить
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : visible.length === 0 ? (
        <div className="p-6 rounded-2xl border border-border/60 bg-muted/40 text-sm text-muted-foreground">
          Новых правок нет.
        </div>
      ) : (
        <div className="grid gap-3">
          {visible.map((r) => {
            const lang = r.language_profiles;
            const langLabel = lang?.language_name || "Язык не указан";
            return (
              <div
                key={r.id}
                className="rounded-2xl border border-border/60 bg-card/70 p-4"
              >
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <Badge className="bg-primary/15 text-primary hover:bg-primary/15">
                    {langLabel}
                    {lang?.language_code ? ` (${lang.language_code})` : ""}
                  </Badge>
                  {lang?.dialect_label && (
                    <Badge variant="secondary">{lang.dialect_label}</Badge>
                  )}
                  {r.exercise_type && (
                    <Badge variant="outline">{r.exercise_type}</Badge>
                  )}
                  {r.processed && <Badge variant="secondary">Обработано</Badge>}
                  <span className="text-xs text-muted-foreground ml-auto">
                    {new Date(r.created_at).toLocaleString("ru-RU")}
                  </span>
                </div>

                <div className="grid gap-2 sm:grid-cols-2 text-sm">
                  <div className="p-3 rounded-xl bg-destructive/10 text-foreground/90">
                    <div className="text-xs text-muted-foreground mb-1">Было</div>
                    {r.original_text}
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-500/10 text-foreground/90">
                    <div className="text-xs text-muted-foreground mb-1">Стало</div>
                    {r.corrected_text}
                  </div>
                </div>

                {r.user_comment && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground/70">Комментарий:</span>{" "}
                    {r.user_comment}
                  </p>
                )}

                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  {r.language_profile_id && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-xl"
                      onClick={() => navigate(`/language-rules/${r.language_profile_id}`)}
                    >
                      <Sparkles className="w-4 h-4 mr-1" />
                      База знаний языка
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={r.processed ? "ghost" : "default"}
                    className="rounded-xl"
                    disabled={busyId === r.id}
                    onClick={() => markProcessed(r.id, !r.processed)}
                  >
                    {busyId === r.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Check className="w-4 h-4 mr-1" />
                        {r.processed ? "Вернуть в новые" : "Отметить обработанной"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
