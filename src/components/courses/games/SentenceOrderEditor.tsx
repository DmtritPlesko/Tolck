import { useEffect } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TeacherGameItem } from "@/services/teacherGamesService";

interface Props {
  items: TeacherGameItem[];
  onChange: (items: TeacherGameItem[]) => void;
  originalLabel: string;
  translationLabel: string;
  helper?: string;
  minLength: number;
}

/** Редактор для игр типа «составь правильный порядок» (как упражнение «поставь слова по порядку»). */
export function SentenceOrderEditor({
  items,
  onChange,
  originalLabel,
  translationLabel,
  helper,
  minLength,
}: Props) {
  const update = (idx: number, patch: Partial<TeacherGameItem>) =>
    onChange(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  const remove = (idx: number) => onChange(items.filter((_, i) => i !== idx));
  const add = () => onChange([...items, { original: "", translation: "" }]);

  useEffect(() => {
    if (items.length === 0) onChange([{ original: "", translation: "" }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const ready = items.filter((it) => it.original.trim() && it.translation.trim()).length;

  return (
    <div className="space-y-3">
      <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
        {items.map((item, idx) => {
          const words = item.original.trim().split(/\s+/).filter(Boolean);
          return (
            <div key={idx} className="rounded-xl border border-primary/15 bg-card p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2 text-xs font-semibold text-primary">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[11px]">
                    {idx + 1}
                  </span>
                  Предложение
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
              <Input
                placeholder={originalLabel}
                value={item.original}
                onChange={(e) => update(idx, { original: e.target.value })}
                className="focus-visible:ring-primary"
              />
              <Input
                placeholder={translationLabel}
                value={item.translation}
                onChange={(e) => update(idx, { translation: e.target.value })}
              />
              {words.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {words.map((w, i) => (
                    <span
                      key={`${w}-${i}`}
                      className="rounded-lg bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              )}
              {words.length === 1 && (
                <p className="text-xs text-amber-600">Нужно минимум 2 слова.</p>
              )}
            </div>
          );
        })}
      </div>

      <Button type="button" variant="outline" size="sm" onClick={add}>
        <Plus className="w-4 h-4 mr-1" /> Предложение
      </Button>



      {ready < minLength && (
        <p className="text-xs text-amber-600">
          Готово {ready} из {minLength} предложений.
        </p>
      )}
    </div>
  );
}
