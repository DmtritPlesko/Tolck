import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Check, X, Trash2, Sparkles, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useIsModerator } from "@/hooks/useIsModerator";
import {
  listLearnedRules,
  setLearnedRuleStatus,
  deleteLearnedRule,
  type LearnedRule,
} from "@/services/learnedRulesService";

interface ProfileMeta {
  id: string;
  language_name: string;
  language_code: string;
  dialect_label: string | null;
  is_dialect: boolean;
}

const CATEGORY_LABEL: Record<string, string> = {
  morphology: "Морфология",
  syntax: "Синтаксис",
  phonology: "Фонетика",
  lexicon: "Лексика",
  orthography: "Орфография",
  pragmatics: "Прагматика",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "На модерации",
  validated: "Подтверждено",
  rejected: "Отклонено",
};

function RuleCard({
  rule,
  onChange,
}: {
  rule: LearnedRule;
  onChange: () => void;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const detail = (rule.rule_detail ?? {}) as {
    wrong_example?: string;
    correct_example?: string;
    explanation?: string;
    trigger?: string;
    pattern?: string;
  };

  const act = async (fn: () => Promise<void>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      toast({ title: msg });
      onChange();
    } catch (e) {
      toast({
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Неизвестная ошибка",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{CATEGORY_LABEL[rule.rule_category] ?? rule.rule_category}</Badge>
              <Badge variant="outline">
                подтверждений: {rule.evidence_count}
              </Badge>
              <Badge variant="outline">
                уверенность: {Math.round(rule.confidence * 100)}%
              </Badge>
              <Badge variant="outline" className="text-xs">{rule.source}</Badge>
            </div>
            <CardTitle className="text-base font-semibold leading-snug">
              {rule.rule_summary}
            </CardTitle>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {(detail.wrong_example || detail.correct_example) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {detail.wrong_example && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-2">
                <div className="text-xs text-destructive mb-1">Неверно</div>
                <div className="font-mono text-sm">{detail.wrong_example}</div>
              </div>
            )}
            {detail.correct_example && (
              <div className="rounded-md border border-emerald-500/40 bg-emerald-500/5 p-2">
                <div className="text-xs text-emerald-600 mb-1">Верно</div>
                <div className="font-mono text-sm">{detail.correct_example}</div>
              </div>
            )}
          </div>
        )}
        {detail.explanation && (
          <p className="text-muted-foreground">{detail.explanation}</p>
        )}
        {detail.pattern && (
          <div className="text-xs text-muted-foreground">
            <span className="font-medium">Паттерн:</span> {detail.pattern}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          {rule.status !== "validated" && (
            <Button
              size="sm"
              variant="default"
              disabled={busy}
              onClick={() => act(() => setLearnedRuleStatus(rule.id, "validated"), "Правило подтверждено")}
            >
              <Check className="h-4 w-4 mr-1" /> Подтвердить
            </Button>
          )}
          {rule.status !== "rejected" && (
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => act(() => setLearnedRuleStatus(rule.id, "rejected"), "Правило отклонено")}
            >
              <X className="h-4 w-4 mr-1" /> Отклонить
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={busy}
            onClick={() => act(() => deleteLearnedRule(rule.id), "Правило удалено")}
          >
            <Trash2 className="h-4 w-4 mr-1" /> Удалить
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LanguageRules() {
  const { profileId } = useParams<{ profileId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isModerator, loading: roleLoading } = useIsModerator();
  const [profile, setProfile] = useState<ProfileMeta | null>(null);
  const [rules, setRules] = useState<LearnedRule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!roleLoading && !isModerator) navigate("/dashboard", { replace: true });
  }, [roleLoading, isModerator, navigate]);


  const reload = async () => {
    if (!profileId) return;
    setLoading(true);
    try {
      const [{ data: p }, rs] = await Promise.all([
        supabase
          .from("language_profiles")
          .select("id, language_name, language_code, dialect_label, is_dialect")
          .eq("id", profileId)
          .maybeSingle(),
        listLearnedRules(profileId),
      ]);
      setProfile(p as ProfileMeta | null);
      setRules(rs);
    } catch (e) {
      toast({
        title: "Ошибка загрузки",
        description: e instanceof Error ? e.message : "Не удалось загрузить правила",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const pending = rules.filter((r) => r.status === "pending");
  const validated = rules.filter((r) => r.status === "validated");
  const rejected = rules.filter((r) => r.status === "rejected");

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="container max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            aria-label="Назад"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Sparkles className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-bold">
                База знаний:{" "}
                {profile?.language_name ?? "загрузка..."}
              </h1>
              {profile?.is_dialect && (
                <Badge variant="secondary">{profile.dialect_label ?? "диалект"}</Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              Правила, которые ИИ извлёк из ваших правок и загруженных текстов.
              Подтверждённые правила используются при генерации новых упражнений.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs defaultValue="pending">
            <TabsList>
              <TabsTrigger value="pending">
                На модерации ({pending.length})
              </TabsTrigger>
              <TabsTrigger value="validated">
                Подтверждённые ({validated.length})
              </TabsTrigger>
              <TabsTrigger value="rejected">
                Отклонённые ({rejected.length})
              </TabsTrigger>
            </TabsList>

            {(["pending", "validated", "rejected"] as const).map((tab) => {
              const list =
                tab === "pending" ? pending : tab === "validated" ? validated : rejected;
              return (
                <TabsContent key={tab} value={tab} className="space-y-3 mt-4">
                  {list.length === 0 ? (
                    <div className="text-center text-muted-foreground py-12">
                      <p>Пока пусто.</p>
                      <p className="text-xs mt-1">
                        {tab === "pending"
                          ? "Правила появятся, когда ученики начнут исправлять упражнения."
                          : tab === "validated"
                          ? "Подтвердите правила из вкладки «На модерации», чтобы они влияли на генерацию."
                          : ""}
                      </p>
                    </div>
                  ) : (
                    list.map((r) => <RuleCard key={r.id} rule={r} onChange={reload} />)
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
        )}
      </div>
    </div>
  );
}
