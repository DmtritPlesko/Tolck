import { useState, useEffect } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { SentencePairEditor } from "./SentencePairEditor";
import { SentenceOrderEditor } from "./SentenceOrderEditor";
import { TypingPairEditor } from "./TypingPairEditor";
import {
  GAME_CATEGORIES,
  findCategoryByType,
  type GameCategorySpec,
} from "./gameCategories";
import { teacherGamesService } from "@/services/teacherGamesService";
import type {
  TeacherGame,
  TeacherGameType,
  TeacherGameItem,
} from "@/services/teacherGamesService";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: TeacherGame | null;
  moduleId?: string | null;
  courseId?: string | null;
  languageProfileId?: string | null;
  targetLanguage?: string;
  ownerId: string;
  onSaved: () => void;
}

type Step = "category" | "content" | "template";

export function TeacherGameEditor({
  open,
  onOpenChange,
  editing,
  moduleId,
  courseId,
  languageProfileId,
  targetLanguage,
  ownerId,
  onSaved,
}: Props) {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("category");
  const [category, setCategory] = useState<GameCategorySpec>(GAME_CATEGORIES[0]);
  const [gameType, setGameType] = useState<TeacherGameType>("blaster");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<TeacherGameItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [descOpen, setDescOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      const cat = findCategoryByType(editing.game_type);
      setCategory(cat);
      setGameType(editing.game_type);
      setTitle(editing.title);
      setDescription(editing.description || "");
      setItems(editing.content?.items || []);
      setStep("content");
    } else {
      setCategory(GAME_CATEGORIES[0]);
      setGameType(GAME_CATEGORIES[0].templates[0].type);
      setTitle("");
      setDescription("");
      setItems([]);
      setStep("category");
    }
  }, [open, editing]);

  const minItems = Math.max(
    ...category.templates.map((t) => t.minItems),
  );
  const selectedTemplate =
    category.templates.find((t) => t.type === gameType) ?? category.templates[0];
  const requiredItems = selectedTemplate.minItems;

  const validItems = items.filter((it) => it.original.trim() && it.translation.trim());
  const contentReady = title.trim().length > 0 && validItems.length >= requiredItems;

  const pickCategory = (cat: GameCategorySpec) => {
    setCategory(cat);
    setGameType(cat.templates[0].type);
    setStep("content");
  };

  const save = async () => {
    if (!contentReady) return;
    setSaving(true);
    try {
      const payload = {
        ownerId,
        moduleId,
        courseId,
        languageProfileId,
        gameType,
        title: title.trim(),
        description: description.trim() || null,
        content: { items: validItems },
      };
      if (editing) {
        await teacherGamesService.update(editing.id, {
          game_type: gameType,
          title: payload.title,
          description: payload.description,
          content: payload.content,
        });
      } else {
        await teacherGamesService.create(payload);
      }
      if (languageProfileId && category.id === "order") {
        void teacherGamesService.cacheExamplesInProfile(
          languageProfileId,
          validItems,
        );
      }
      toast({ title: editing ? "Игра обновлена" : "Игра создана" });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      console.error(err);
      toast({ title: "Не удалось сохранить", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const stepLabel =
    step === "category"
      ? "Шаг 1 из 3 — тип задания"
      : step === "content"
        ? "Шаг 2 из 3 — содержимое"
        : "Шаг 3 из 3 — визуальный шаблон";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? "Редактировать игру" : "Новая игра"}</DialogTitle>
          <DialogDescription>{stepLabel}</DialogDescription>
        </DialogHeader>

        {step === "category" && (
          <div className="space-y-2 py-2">
            {GAME_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => pickCategory(cat)}
                className="w-full text-left rounded-xl border p-4 transition hover:border-primary hover:bg-primary/5"
              >
                <p className="font-semibold text-primary">{cat.label}</p>
                <p className="text-sm text-muted-foreground">{cat.description}</p>
              </button>
            ))}
          </div>
        )}

        {step === "content" && (
          <div className="space-y-4 py-2">
            <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm font-medium text-primary">
              {category.label}
            </div>

            <div>
              <Label htmlFor="tg-title" className="text-primary font-semibold">
                Название
              </Label>
              <Input
                id="tg-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="focus-visible:ring-primary"
                placeholder="Например: Прошедшее время — глаголы движения"
              />
            </div>

            <div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="px-0 h-auto text-sm text-muted-foreground hover:bg-transparent"
                onClick={() => setDescOpen((v) => !v)}
              >
                {descOpen ? (
                  <ChevronDown className="w-4 h-4 mr-1" />
                ) : (
                  <ChevronRight className="w-4 h-4 mr-1" />
                )}
                Описание
                {!descOpen && description.trim() && (
                  <span className="ml-2 truncate max-w-[220px] text-xs">
                    — {description.trim()}
                  </span>
                )}
              </Button>
              {descOpen && (
                <Textarea
                  id="tg-desc"
                  rows={2}
                  className="mt-2"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              )}
            </div>

            <div>
              <Label className="font-semibold">
                Содержимое{" "}
                <span
                  className={
                    validItems.length >= requiredItems
                      ? "text-emerald-600"
                      : "text-amber-600"
                  }
                >
                  {validItems.length}/{requiredItems}
                </span>
              </Label>
              <div className="mt-2">

                {category.editor === "order" ? (
                  <SentenceOrderEditor
                    items={items}
                    onChange={setItems}
                    originalLabel={category.originalLabel}
                    translationLabel={category.translationLabel}
                    helper={category.helper}
                    minLength={requiredItems}
                  />
                ) : category.editor === "typing" ? (
                  <TypingPairEditor
                    items={items}
                    onChange={setItems}
                    originalLabel={category.originalLabel}
                    translationLabel={category.translationLabel}
                    helper={category.helper}
                    minLength={requiredItems}
                    targetLanguage={targetLanguage}
                  />
                ) : (
                  <SentencePairEditor
                    items={items}
                    onChange={setItems}
                    targetLanguage={targetLanguage}
                    originalLabel={category.originalLabel}
                    translationLabel={category.translationLabel}
                    helper={category.helper}
                    minLength={requiredItems}
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {step === "template" && (
          <div className="space-y-3 py-2">

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {category.templates.map((t) => {
                const Icon = t.icon;
                const active = gameType === t.type;
                const enough = validItems.length >= t.minItems;
                return (
                  <button
                    key={t.type}
                    type="button"
                    onClick={() => setGameType(t.type)}
                    disabled={!enough}
                    className={`relative flex flex-col items-center gap-1 p-3 rounded-xl border text-xs transition ${
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:border-primary/50"
                    } ${enough ? "" : "opacity-50 cursor-not-allowed"}`}
                  >
                    {active && <Check className="w-3.5 h-3.5 absolute top-2 right-2" />}
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{t.label}</span>
                    <span className="text-[11px] text-muted-foreground text-center leading-tight">
                      {enough ? t.hint : `Нужно ${t.minItems} пар`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-between gap-2 pt-2 border-t sticky bottom-0 bg-background">
          <div>
            {step !== "category" && !(editing && step === "content") && (
              <Button
                variant="ghost"
                onClick={() => setStep(step === "template" ? "content" : "category")}
              >
                <ArrowLeft className="w-4 h-4 mr-1" /> Назад
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            {step === "content" && (
              <Button onClick={() => setStep("template")} disabled={!contentReady}>
                Далее — шаблон
              </Button>
            )}
            {step === "template" && (
              <Button onClick={save} disabled={!contentReady || saving}>
                {saving ? "Сохраняю…" : editing ? "Сохранить" : "Создать игру"}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
