import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { WORK_FORMATS } from "@/lib/workFormats";

interface WorkFormatPickerProps {
  value: string[];
  onChange: (value: string[]) => void;
}

export function WorkFormatPicker({ value, onChange }: WorkFormatPickerProps) {
  const toggle = (code: string) => {
    onChange(value.includes(code) ? value.filter(c => c !== code) : [...value, code]);
  };

  return (
    <div className="space-y-2">
      <Label>Формат работы (опционально)</Label>
      <p className="text-xs text-muted-foreground">
        Если ничего не выбрано — модуль считается универсальным.
      </p>
      <div className="flex flex-wrap gap-2">
        {WORK_FORMATS.map((f) => {
          const active = value.includes(f.code);
          return (
            <button
              key={f.code}
              type="button"
              onClick={() => toggle(f.code)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:bg-muted",
              )}
            >
              <span className="mr-1">{f.emoji}</span>
              {f.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
