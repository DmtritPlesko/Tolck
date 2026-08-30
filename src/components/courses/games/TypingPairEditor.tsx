import { useEffect, useState } from "react";
import { Plus, Trash2, ArrowLeftRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { suggestTranslations } from "@/services/translationService";
import { getLanguageEnglishName } from "@/lib/languageNames";
import type { TeacherGameItem } from "@/services/teacherGamesService";

interface Props {
  items: TeacherGameItem[];
  onChange: (items: TeacherGameItem[]) => void;
  originalLabel: string;
  translationLabel: string;
  helper?: string;
  minLength: number;
  targetLanguage?: string;
}

/** Редактор для игр с ручным вводом ответа — как упражнение «Перевод». */
export function TypingPairEditor({
  items,
  onChange,
  originalLabel,
  translationLabel,
  helper,
  minLength,
  targetLanguage,
}: Props) {
  const { toast } = useToast();
  const [translating, setTranslating] = useState(false);

  const update = (idx: number, patch: Partial<TeacherGameItem>) =>
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const remove = (idx: number) => onChange(items.filter((_, i) => i !== idx));
  const add = () => onChange([...items, { original: "", translation: "" }]);
  const swapAll = () =>
    onChange(items.map((it) => ({ ...it, original: it.translation, translation: it.original })));

  useEffect(() => {
    if (items.length === 0) onChange([{ original: "", translation: "" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);



  const autoTranslate = async () => {
    if (!targetLanguage) return;
    const missing = items
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => it.original.trim() && !it.translation.trim());
    if (!missing.length) {
      toast({ title: "Нечего переводить" });
      return;
    }
    setTranslating(true);
    try {
      const langName = getLanguageEnglishName(targetLanguage) || targetLanguage;
      const translations = await suggestTranslations({
        words: missing.map(({ it }) => it.original.trim()),
        sourceLanguage: langName,
        sourceLanguageCode: targetLanguage,
      });
      const map = new Map(translations.map((t) => [t.word, t.translation]));
      const next = [...items];
      missing.forEach(({ idx }) => {
        const t = map.get(next[idx].original.trim());
        if (t) next[idx] = { ...next[idx], translation: t };
      });
      onChange(next);
    } catch (err) {
      console.error(err);
      toast({ title: "Ошибка перевода", variant: "destructive" });
    } finally {
      setTranslating(false);
    }
  };

  const ready = items.filter((it) => it.original.trim() && it.translation.trim()).length;

  return (
    <div className="space-y-3">
      <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
        {items.map((item, idx) => (
          <div key={idx} className="rounded-xl border border-primary/15 bg-card p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-2 text-xs font-semibold text-primary">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[11px]">
                  {idx + 1}
                </span>
                Задание
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive"
                onClick={() => remove(idx)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-primary">{originalLabel}</Label>
                <Textarea
                  rows={2}
                  className="focus-visible:ring-primary"
                  value={item.original}
                  onChange={(e) => update(idx, { original: e.target.value })}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="mx-auto rounded-full border border-primary/30 text-primary"
                onClick={() =>
                  update(idx, { original: item.translation, translation: item.original })
                }
                title="Поменять местами"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </Button>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-accent-foreground/70">
                  {translationLabel}
                </Label>
                <Textarea
                  rows={2}
                  value={item.translation}
                  onChange={(e) => update(idx, { translation: e.target.value })}
                />
              </div>
            </div>
          </div>
        ))}
      </div>


      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="w-4 h-4 mr-1" /> Задание
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={swapAll} disabled={!items.length}>
          <ArrowLeftRight className="w-4 h-4 mr-1" /> Поменять все местами
        </Button>
        {targetLanguage && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={autoTranslate}
            disabled={translating}
          >
            <Sparkles className="w-4 h-4 mr-1" />
            {translating ? "Перевожу…" : "Подсказать переводы"}
          </Button>
        )}
      </div>

      {ready < minLength && (
        <p className="text-xs text-amber-600">
          Готово {ready} из {minLength} заданий.
        </p>
      )}
    </div>
  );
}
