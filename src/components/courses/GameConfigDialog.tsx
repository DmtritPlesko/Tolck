import { useState, useEffect, useMemo } from "react";
import {
  Settings,
  Plus,
  Trash2,
  Save,
  Eye,
  Sparkles,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { setCachedModuleSoupSentences, invalidateModuleSoupSentences } from "@/lib/moduleSoupCache";
import { CorrectSentenceButton } from "@/components/learning/CorrectSentenceButton";

export interface MatchPair {
  front: string;
  back: string;
  hint?: string;
}

export interface GameConfig {
  selectedWordIds?: string[]; // empty/undefined = all
  maxRounds?: number;
  speedMultiplier?: number; // 0.5 .. 2
  customSentences?: { original: string; words: string[]; dish?: { name: string; wikipediaTitle?: string; description?: string } }[];
  customPairs?: MatchPair[];
}

interface Word {
  id: string;
  word: string;
  translation: string;
}

interface Props {
  activityId?: string;
  moduleId?: string;
  gameType: string;
  gameLabel: string;
  lessonWords: Word[];
  initial: GameConfig;
  onSaved: (config: GameConfig) => void;
}

const supportsSentences = (t: string) => t === "soup";
const supportsPairs = (t: string) => t === "match_pairs";
const supportsSpeed = (t: string) => ["plane", "blaster"].includes(t);

const ROUNDS_HARD_MAX = 30;
const ROUNDS_HARD_MIN = 1;

export const GameConfigDialog = ({
  activityId,
  moduleId,
  gameType,
  gameLabel,
  lessonWords,
  initial,
  onSaved,
}: Props) => {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [allWords, setAllWords] = useState(true);
  const [maxRounds, setMaxRounds] = useState<number>(10);
  const [speed, setSpeed] = useState<number>(1);
  const [sentences, setSentences] = useState<{ original: string; target: string; dish?: { name: string; wikipediaTitle?: string; description?: string } }[]>([]);
  const [pairs, setPairs] = useState<MatchPair[]>([]);

  useEffect(() => {
    if (!open) return;
    const ids = initial.selectedWordIds || [];
    setAllWords(ids.length === 0);
    setSelectedIds(new Set(ids));
    setMaxRounds(initial.maxRounds ?? 10);
    setSpeed(initial.speedMultiplier ?? 1);
    setSentences(
      (initial.customSentences || []).map((s) => ({
        original: s.original,
        target: s.words.join(" "),
        dish: s.dish,
      }))
    );
    setPairs(initial.customPairs ? [...initial.customPairs] : []);
  }, [open, initial]);

  const toggleWord = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addSentence = () => setSentences((s) => [...s, { original: "", target: "" }]);
  const removeSentence = (i: number) =>
    setSentences((s) => s.filter((_, idx) => idx !== i));
  const updateSentence = (i: number, field: "original" | "target", val: string) =>
    setSentences((s) => s.map((it, idx) => (idx === i ? { ...it, [field]: val } : it)));

  const addPair = () => setPairs((p) => [...p, { front: "", back: "", hint: "" }]);
  const removePair = (i: number) =>
    setPairs((p) => p.filter((_, idx) => idx !== i));
  const updatePair = (i: number, field: keyof MatchPair, val: string) =>
    setPairs((p) => p.map((it, idx) => (idx === i ? { ...it, [field]: val } : it)));

  const fillPairsFromWords = () => {
    if (lessonWords.length === 0) {
      toast({
        title: "Нет слов в уроке",
        description: "Сначала добавьте слова",
        variant: "destructive",
      });
      return;
    }
    setPairs(lessonWords.map((w) => ({ front: w.word, back: w.translation, hint: "" })));
    toast({ title: "Пары заполнены из слов урока" });
  };

  const fillSentencesFromWords = () => {
    if (lessonWords.length === 0) {
      toast({
        title: "Нет слов в уроке",
        description: "Сначала добавьте слова",
        variant: "destructive",
      });
      return;
    }
    setSentences(
      lessonWords.slice(0, 5).map((w) => ({
        original: w.translation,
        target: w.word,
      }))
    );
    toast({ title: "Заполнено из слов урока" });
  };

  const generateWithAI = async () => {
    if (lessonWords.length === 0) {
      toast({
        title: "Нет слов",
        description: "Добавьте слова в урок для генерации",
        variant: "destructive",
      });
      return;
    }
    setGeneratingAI(true);
    try {
      const exerciseType = supportsPairs(gameType) ? "match_arrows" : "translation";
      const response = await supabase.functions.invoke("generate-exercise-content", {
        body: {
          exerciseType,
          words: lessonWords.map((w) => ({ word: w.word, translation: w.translation })),
          moduleId,
        },
      });
      if (response.error) throw new Error(response.error.message);
      if (response.data?.error) throw new Error(response.data.error);

      if (supportsPairs(gameType)) {
        const aiPairs = (response.data?.settings?.pairs || []) as Array<{
          left: string;
          right: string;
        }>;
        if (aiPairs.length === 0) throw new Error("AI не вернул пары");
        setPairs(aiPairs.map((p) => ({ front: p.left, back: p.right, hint: "" })));
      } else if (supportsSentences(gameType)) {
        const aiSentences = (response.data?.settings?.sentences || []) as Array<{
          source?: string;
          original?: string;
          target?: string;
          words?: string[];
          dish?: { name: string; wikipediaTitle?: string; description?: string };
        }>;
        const mapped = aiSentences
          .map((s) => ({
            original: (s.original ?? s.source ?? "").trim(),
            target: (Array.isArray(s.words) ? s.words.join(" ") : s.target ?? "").trim(),
            dish: s.dish,
          }))
          .filter((s) => s.original && s.target);
        if (mapped.length === 0) throw new Error("AI не вернул предложения");
        setSentences(mapped);

      }
      toast({ title: "Сгенерировано AI" });
    } catch (e) {
      console.error(e);
      toast({
        title: "Ошибка генерации",
        description: e instanceof Error ? e.message : "Попробуйте ещё раз",
        variant: "destructive",
      });
    } finally {
      setGeneratingAI(false);
    }
  };

  const availableWordsCount = allWords ? lessonWords.length : selectedIds.size;
  const availableContentCount = supportsPairs(gameType)
    ? pairs.filter((p) => p.front.trim() && p.back.trim()).length || availableWordsCount
    : supportsSentences(gameType)
      ? sentences.filter((s) => s.original.trim() && s.target.trim()).length || availableWordsCount
      : availableWordsCount;

  const recommendedMax = Math.max(1, Math.min(ROUNDS_HARD_MAX, availableContentCount || ROUNDS_HARD_MAX));
  const roundsExceedsContent = availableContentCount > 0 && maxRounds > availableContentCount;

  const handleSave = async () => {
    setSaving(true);
    try {
      const config: GameConfig = {
        selectedWordIds: allWords ? [] : Array.from(selectedIds),
        maxRounds: Math.max(ROUNDS_HARD_MIN, Math.min(ROUNDS_HARD_MAX, Math.round(maxRounds))),
        speedMultiplier: Math.max(0.5, Math.min(2, speed)),
        customSentences: sentences
          .filter((s) => s.original.trim() && s.target.trim())
          .map((s) => ({
            original: s.original.trim(),
            words: s.target.trim().split(/\s+/),
            dish: s.dish,
          })),
        customPairs: pairs
          .filter((p) => p.front.trim() && p.back.trim())
          .map((p) => ({
            front: p.front.trim(),
            back: p.back.trim(),
            hint: p.hint?.trim() || undefined,
          })),
      };

      const { error } = moduleId
        ? await supabase
            .from("module_game_configs")
            .upsert(
              { module_id: moduleId, game_type: gameType, settings: config as never },
              { onConflict: "module_id,game_type" }
            )
        : activityId
          ? await supabase
              .from("lesson_activities")
              .update({ settings: config as never })
              .eq("id", activityId)
          : { error: new Error("Не указано место сохранения настроек") };

      if (error) throw error;

      // Keep the session-scoped Soup sentence cache in sync so lessons
      // opened right after saving use the fresh sentences without a refetch.
      if (moduleId && gameType === "soup") {
        setCachedModuleSoupSentences(moduleId, config.customSentences || []);
      } else if (moduleId) {
        invalidateModuleSoupSentences(moduleId);
      }

      onSaved(config);
      setOpen(false);
      toast({ title: "Настройки сохранены" });
    } catch (e) {
      console.error(e);
      toast({
        title: "Ошибка сохранения",
        description: e instanceof Error ? e.message : "Попробуйте ещё раз",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const showContentEditor = supportsPairs(gameType) || supportsSentences(gameType);

  // ===== Preview =====
  const previewItems = useMemo(() => {
    if (supportsPairs(gameType)) {
      const list = pairs.length > 0
        ? pairs
        : lessonWords.map((w) => ({ front: w.word, back: w.translation }));
      return list.slice(0, Math.min(maxRounds, list.length));
    }
    return [];
  }, [gameType, pairs, lessonWords, maxRounds]);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Настройки игры"
        title="Настройки игры"
        className="h-7 w-7 rounded-full bg-background/70 backdrop-blur-sm text-foreground/70 hover:text-foreground hover:bg-background/90 shadow-sm [&_svg]:size-3.5"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <Settings />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Настройка: {gameLabel}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Настройте, какие слова и как будут использоваться в игре.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="settings" className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="settings" className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Настройки
              </TabsTrigger>
              <TabsTrigger value="preview" className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                Предпросмотр
              </TabsTrigger>
            </TabsList>

            <TabsContent value="settings" className="flex-1 overflow-hidden mt-4">
              <ScrollArea className="h-[60vh] pr-4 -mr-4">
                <div className="space-y-5 pb-2">
                  {/* Words header */}
                  <div className="p-3 bg-muted/50 rounded-lg space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-sm font-medium">
                        Доступные слова урока: {lessonWords.length}
                      </span>
                      {showContentEditor && (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={
                              supportsPairs(gameType)
                                ? fillPairsFromWords
                                : fillSentencesFromWords
                            }
                          >
                            Заполнить из слов
                          </Button>
                          <Button
                            size="sm"
                            disabled={generatingAI || lessonWords.length === 0}
                            onClick={generateWithAI}
                          >
                            {generatingAI ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                                Генерация...
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-4 h-4 mr-1" />
                                AI Генерация
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                    {lessonWords.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {lessonWords.slice(0, 12).map((w) => (
                          <Badge
                            key={w.id}
                            variant="secondary"
                            className="text-xs bg-yellow-100 text-yellow-900 hover:bg-yellow-100 dark:bg-yellow-900/40 dark:text-yellow-100"
                          >
                            {w.word}
                          </Badge>
                        ))}
                        {lessonWords.length > 12 && (
                          <Badge variant="outline" className="text-xs">
                            +{lessonWords.length - 12}
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Words selection */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-base font-semibold">
                        Слова для игры{" "}
                        <Badge variant="secondary" className="ml-2">
                          {availableWordsCount}
                        </Badge>
                      </Label>
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={allWords}
                          onCheckedChange={(v) => setAllWords(!!v)}
                        />
                        Все слова урока
                      </label>
                    </div>
                    {!allWords && (
                      <div className="rounded-lg border max-h-56 overflow-y-auto">
                        {lessonWords.map((w) => (
                          <label
                            key={w.id}
                            className="flex items-center gap-3 px-3 py-2 hover:bg-muted/50 cursor-pointer border-b last:border-b-0"
                          >
                            <Checkbox
                              checked={selectedIds.has(w.id)}
                              onCheckedChange={() => toggleWord(w.id)}
                            />
                            <span className="font-medium">{w.word}</span>
                            <span className="text-muted-foreground text-sm">
                              — {w.translation}
                            </span>
                          </label>
                        ))}
                        {lessonWords.length === 0 && (
                          <p className="px-3 py-4 text-sm text-muted-foreground text-center">
                            Сначала добавьте слова в урок
                          </p>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Pairs editor */}
                  {supportsPairs(gameType) && (
                    <>
                      <Separator />
                      <section className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-base font-semibold">
                            Пары слов
                            <Badge variant="secondary" className="ml-2">
                              {pairs.length}
                            </Badge>
                          </Label>
                          <Button size="sm" onClick={addPair}>
                            <Plus className="w-4 h-4 mr-1" /> Добавить пару
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Если пары заданы — игра использует их вместо слов урока.
                        </p>
                        <div className="space-y-3">
                          {pairs.map((p, i) => (
                            <div
                              key={i}
                              className="p-3 border rounded-xl bg-card space-y-2"
                            >
                              <div className="flex items-start gap-2">
                                <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                                  {i + 1}.
                                </span>
                                <div className="flex-1 grid grid-cols-2 gap-2">
                                  <Input
                                    placeholder="Лицевая сторона"
                                    value={p.front}
                                    onChange={(e) =>
                                      updatePair(i, "front", e.target.value)
                                    }
                                  />
                                  <Input
                                    placeholder="Обратная сторона"
                                    value={p.back}
                                    onChange={(e) =>
                                      updatePair(i, "back", e.target.value)
                                    }
                                  />
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-destructive shrink-0"
                                  onClick={() => removePair(i)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                              <div className="pl-8">
                                <Input
                                  placeholder="Подсказка (необязательно)"
                                  value={p.hint || ""}
                                  onChange={(e) =>
                                    updatePair(i, "hint", e.target.value)
                                  }
                                />
                              </div>
                            </div>
                          ))}
                          {pairs.length === 0 && (
                            <p className="text-sm text-muted-foreground text-center py-4 border rounded-lg border-dashed">
                              Пары не заданы — игра возьмёт слова урока
                            </p>
                          )}
                        </div>
                      </section>
                    </>
                  )}

                  {/* Custom sentences (Soup) */}
                  {supportsSentences(gameType) && (
                    <>
                      <Separator />
                      <section className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label className="text-base font-semibold">
                            Свои предложения
                            <Badge variant="secondary" className="ml-2">
                              {sentences.length}
                            </Badge>
                          </Label>
                          <Button size="sm" onClick={addSentence}>
                            <Plus className="w-4 h-4 mr-1" /> Добавить
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Перевод на родном языке + правильный порядок слов на изучаемом.
                        </p>
                        <div className="space-y-2">
                          {sentences.map((s, i) => (
                            <div
                              key={i}
                              className="flex gap-2 items-start p-3 rounded-xl border bg-card"
                            >
                              <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                                {i + 1}.
                              </span>
                              <div className="flex-1 space-y-2">
                                <Input
                                  placeholder="Перевод (родной язык)"
                                  value={s.original}
                                  onChange={(e) =>
                                    updateSentence(i, "original", e.target.value)
                                  }
                                />
                                <Input
                                  placeholder="Слова через пробел (изучаемый язык)"
                                  value={s.target}
                                  onChange={(e) =>
                                    updateSentence(i, "target", e.target.value)
                                  }
                                />
                                {(s.original.trim() || s.target.trim()) && (
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <span>Нейросеть ошиблась?</span>
                                    <CorrectSentenceButton
                                      variant="hint"
                                      originalText={`${s.original.trim()} → ${s.target.trim()}`}
                                      moduleId={moduleId ?? null}
                                      exerciseType={`game:${gameType}`}
                                    />
                                  </div>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive shrink-0"
                                onClick={() => removeSentence(i)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </section>
                    </>
                  )}

                  <Separator />

                  {/* Rounds */}
                  <section className="space-y-3">
                    <Label className="text-base font-semibold">
                      Количество раундов:{" "}
                      <Badge variant="secondary">{maxRounds}</Badge>
                    </Label>
                    <Slider
                      value={[maxRounds]}
                      min={ROUNDS_HARD_MIN}
                      max={ROUNDS_HARD_MAX}
                      step={1}
                      onValueChange={(v) => setMaxRounds(v[0])}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{ROUNDS_HARD_MIN}</span>
                      <span>{ROUNDS_HARD_MAX}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {supportsPairs(gameType)
                        ? `Доступно пар: ${availableContentCount}. Рекомендуется не более ${recommendedMax} раундов.`
                        : supportsSentences(gameType)
                          ? `Доступно предложений: ${availableContentCount}. Рекомендуется не более ${recommendedMax} раундов.`
                          : `Доступно слов: ${availableContentCount}. Рекомендуется не более ${recommendedMax} раундов.`}
                    </p>
                    {roundsExceedsContent && (
                      <div className="flex items-start gap-2 p-2 rounded-md border border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-100 dark:border-amber-700/50 text-xs">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          Раундов больше, чем доступно элементов ({availableContentCount}). Часть будет повторяться.
                        </span>
                      </div>
                    )}
                  </section>

                  {/* Speed (only for action games) */}
                  {supportsSpeed(gameType) && (
                    <>
                      <Separator />
                      <section className="space-y-3">
                        <Label className="text-base font-semibold">
                          Скорость:{" "}
                          <Badge variant="secondary">{speed.toFixed(2)}x</Badge>
                        </Label>
                        <Slider
                          value={[speed]}
                          min={0.5}
                          max={2}
                          step={0.05}
                          onValueChange={(v) => setSpeed(v[0])}
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>0.5x</span>
                          <span>2x</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Множитель базовой скорости. Меньше = легче, больше = сложнее.
                        </p>
                      </section>
                    </>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="preview" className="flex-1 overflow-hidden mt-4">
              <div className="border rounded-xl p-4 bg-background h-[60vh] overflow-y-auto">
                <div className="mb-3 pb-3 border-b flex items-center justify-between">
                  <h4 className="font-medium text-sm text-muted-foreground">
                    Так увидит ученик
                  </h4>
                  <Badge variant="secondary">{gameLabel}</Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                  <div className="p-2 rounded-lg bg-muted/50">
                    <div className="text-xs text-muted-foreground">Раундов</div>
                    <div className="font-semibold">{maxRounds}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/50">
                    <div className="text-xs text-muted-foreground">Слов в игре</div>
                    <div className="font-semibold">{availableWordsCount}</div>
                  </div>
                  {supportsSpeed(gameType) && (
                    <div className="p-2 rounded-lg bg-muted/50 col-span-2">
                      <div className="text-xs text-muted-foreground">Скорость</div>
                      <div className="font-semibold">{speed.toFixed(2)}x</div>
                    </div>
                  )}
                </div>

                {supportsPairs(gameType) && previewItems.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {previewItems.map((p, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg border bg-card text-center"
                      >
                        <div className="font-semibold">{p.front}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {p.back}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {supportsSentences(gameType) && sentences.length > 0 && (
                  <div className="space-y-2">
                    {sentences.slice(0, maxRounds).map((s, i) => (
                      <div key={i} className="p-3 rounded-lg border bg-card">
                        <div className="text-xs text-muted-foreground">
                          {s.original}
                        </div>
                        <div className="font-medium">{s.target}</div>
                      </div>
                    ))}
                  </div>
                )}

                {!supportsPairs(gameType) &&
                  !supportsSentences(gameType) && (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Игра использует слова урока с заданными выше параметрами.
                    </p>
                  )}
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Отмена
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="w-4 h-4 mr-2" />
              {saving ? "Сохранение..." : "Сохранить"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
