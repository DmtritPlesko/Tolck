import { useEffect, useState } from "react";
import { Plus, Trash2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { suggestTranslations } from "@/services/translationService";
import { getLanguageEnglishName } from "@/lib/languageNames";
import type { TeacherGameItem } from "@/services/teacherGamesService";

interface Props {
  items: TeacherGameItem[];
  onChange: (items: TeacherGameItem[]) => void;
  targetLanguage?: string;
  originalLabel?: string;
  translationLabel?: string;
  helper?: string;
  minLength?: number;
}

export function SentencePairEditor({
  items,
  onChange,
  targetLanguage,
  originalLabel = "Оригинал (изучаемый язык)",
  translationLabel = "Перевод (родной язык)",
  helper,
  minLength = 1,
}: Props) {
  const { toast } = useToast();
  const [translating, setTranslating] = useState(false);

  const update = (idx: number, patch: Partial<TeacherGameItem>) => {
    const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange(next);
  };
  const remove = (idx: number) => onChange(items.filter((_, i) => i !== idx));
  const add = () => onChange([...items, { original: "", translation: "" }]);

  useEffect(() => {
    if (items.length === 0) onChange([{ original: "", translation: "" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);





  const autoTranslate = async () => {
    if (!targetLanguage) {
      toast({ title: "Язык не определён", variant: "destructive" });
      return;
    }
    const missing = items
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => it.original.trim() && !it.translation.trim());
    if (missing.length === 0) {
      toast({ title: "Нечего переводить" });
      return;
    }
    setTranslating(true);
    try {
      const langName = getLanguageEnglishName(targetLanguage) || targetLanguage;
      const words = missing.map(({ it }) => it.original.trim());
      const translations = await suggestTranslations({
        words,
        sourceLanguage: langName,
        sourceLanguageCode: targetLanguage,
      });
      const map = new Map(translations.map((t) => [t.word, t.translation]));
      const next = [...items];
      let filled = 0;
      missing.forEach(({ idx }) => {
        const t = map.get(next[idx].original.trim());
        if (t) {
          next[idx] = { ...next[idx], translation: t };
          filled += 1;
        }
      });
      onChange(next);
      toast({ title: `Заполнено переводов: ${filled}` });
    } catch (err) {
      console.error(err);
      toast({ title: "Ошибка перевода", variant: "destructive" });
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1.5rem_1fr_1fr_2rem] gap-2 px-0.5">
        <span />
        <Label className="text-xs font-semibold text-primary">{originalLabel}</Label>
        <Label className="text-xs font-semibold text-accent-foreground/70">{translationLabel}</Label>
        <span />
      </div>

      <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
        {items.map((item, idx) => (
          <div key={idx} className="grid grid-cols-[1.5rem_1fr_1fr_2rem] gap-2 items-center">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
              {idx + 1}
            </span>
            <Input
              value={item.original}
              onChange={(e) => update(idx, { original: e.target.value })}
              className="focus-visible:ring-primary"
            />
            <Input
              value={item.translation}
              onChange={(e) => update(idx, { translation: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => remove(idx)}
              className="text-destructive shrink-0 h-8 w-8"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>


      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <Plus className="w-4 h-4 mr-1" /> Строка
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


      {minLength > 0 && items.filter((it) => it.original.trim() && it.translation.trim()).length < minLength && (
        <p className="text-xs text-amber-600">
          Нужно минимум {minLength} завершённых пар для этой игры.
        </p>
      )}
    </div>
  );
}
