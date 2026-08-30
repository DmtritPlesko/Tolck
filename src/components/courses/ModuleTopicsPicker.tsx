import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { MODULE_TOPICS } from "@/lib/moduleTopics";
import { Label } from "@/components/ui/label";

interface ModuleTopicsPickerProps {
  value: string[];
  onChange: (topics: string[]) => void;
  label?: string;
  hint?: string;
}

export function ModuleTopicsPicker({
  value,
  onChange,
  label = "Темы модуля",
  hint = "Помогают подобрать модуль ученикам по их интересам",
}: ModuleTopicsPickerProps) {
  const toggle = (code: string) => {
    onChange(value.includes(code) ? value.filter(c => c !== code) : [...value, code]);
  };
  return (
    <div className="space-y-2">
      <div>
        <Label>{label}</Label>
        {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {MODULE_TOPICS.map(t => {
          const active = value.includes(t.code);
          return (
            <motion.button
              key={t.code}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => toggle(t.code)}
              className={`p-2.5 rounded-xl border-2 text-left transition-all flex items-center gap-2 min-w-0 ${
                active ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"
              }`}
            >
              <span className="text-lg shrink-0">{t.emoji}</span>
              <span className="text-xs sm:text-sm font-medium text-foreground leading-tight flex-1 truncate">
                {t.label}
              </span>
              {active && <Check className="w-4 h-4 text-primary shrink-0" />}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
