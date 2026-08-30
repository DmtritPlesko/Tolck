import { useState, forwardRef } from "react";
import { motion } from "framer-motion";
import { Settings2, ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface AnalysisPreferencesData {
  useBaseForm: boolean;
  extractAllWords: boolean;
  filterByDifficulty: boolean;
  difficultyLevels: string[];
  filterByPartOfSpeech: boolean;
  partsOfSpeech: string[];
  customPartOfSpeech: string;
  specialWishes: string;
}

interface AnalysisPreferencesProps {
  preferences: AnalysisPreferencesData;
  onChange: (preferences: AnalysisPreferencesData) => void;
}

const difficultyOptions = ["A1", "A2", "B1", "B2", "C1", "C2"];

const partOfSpeechOptions = [
  { value: "noun", label: "Существительные" },
  { value: "verb", label: "Глаголы" },
  { value: "adjective", label: "Прилагательные" },
  { value: "adverb", label: "Наречия" },
  { value: "pronoun", label: "Местоимения" },
  { value: "preposition", label: "Предлоги" },
  { value: "conjunction", label: "Союзы" },
  { value: "custom", label: "Своё..." },
];

export const AnalysisPreferences = forwardRef<HTMLDivElement, AnalysisPreferencesProps>(
  ({ preferences, onChange }, ref) => {
  const [isOpen, setIsOpen] = useState(true);

  const updatePreference = <K extends keyof AnalysisPreferencesData>(
    key: K,
    value: AnalysisPreferencesData[K]
  ) => {
    onChange({ ...preferences, [key]: value });
  };

  const toggleDifficulty = (level: string) => {
    const current = preferences.difficultyLevels;
    const updated = current.includes(level)
      ? current.filter((l) => l !== level)
      : [...current, level];
    updatePreference("difficultyLevels", updated);
  };

  const togglePartOfSpeech = (pos: string) => {
    const current = preferences.partsOfSpeech;
    const updated = current.includes(pos)
      ? current.filter((p) => p !== pos)
      : [...current, pos];
    updatePreference("partsOfSpeech", updated);
  };

  const showCustomInput = preferences.partsOfSpeech.includes("custom");

  return (
    <div ref={ref}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen} className="w-full">
        <CollapsibleTrigger asChild>
          <Button
            variant="outline"
            className="w-full justify-between mb-3 bg-muted/50 hover:bg-muted"
          >
            <div className="flex items-center gap-2">
              <Settings2 className="w-4 h-4" />
              <span>Настройки анализа</span>
              <Sparkles className="w-3 h-3 text-primary" />
            </div>
            {isOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 p-4 bg-muted/30 rounded-lg border"
          >
            {/* Base form toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Начальная форма слов</Label>
                <p className="text-xs text-muted-foreground">
                  Выписывать слова в начальной форме или как в тексте
                </p>
              </div>
              <div 
                onClick={(e) => e.stopPropagation()} 
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <Switch
                  checked={preferences.useBaseForm}
                  onCheckedChange={(checked) => updatePreference("useBaseForm", checked)}
                />
              </div>
            </div>

            <div className="border-t pt-4">
              {/* Extract all words toggle */}
              <div className="flex items-center justify-between mb-4">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">Выписать все слова</Label>
                  <p className="text-xs text-muted-foreground">
                    Извлечь все уникальные слова из текста
                  </p>
                </div>
                <div 
                  onClick={(e) => e.stopPropagation()} 
                  onPointerDown={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <Switch
                    checked={preferences.extractAllWords}
                    onCheckedChange={(checked) => {
                      updatePreference("extractAllWords", checked);
                      if (checked) {
                        updatePreference("filterByDifficulty", false);
                      }
                    }}
                  />
                </div>
              </div>

            {/* Difficulty filter - only show if not extracting all */}
            {!preferences.extractAllWords && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-3 mb-4"
              >
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium">Фильтр по сложности</Label>
                    <p className="text-xs text-muted-foreground">
                      Выписать слова определённого уровня
                    </p>
                  </div>
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                  >
                    <Switch
                      checked={preferences.filterByDifficulty}
                      onCheckedChange={(checked) =>
                        updatePreference("filterByDifficulty", checked)
                      }
                    />
                  </div>
                </div>

                {preferences.filterByDifficulty && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-wrap gap-2"
                  >
                    {difficultyOptions.map((level) => (
                      <Badge
                        key={level}
                        variant={
                          preferences.difficultyLevels.includes(level)
                            ? "default"
                            : "outline"
                        }
                        className="cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => toggleDifficulty(level)}
                      >
                        {level}
                      </Badge>
                    ))}
                  </motion.div>
                )}
              </motion.div>
            )}
          </div>

          <div className="border-t pt-4">
            {/* Part of speech filter */}
            <div className="flex items-center justify-between mb-3">
              <div className="space-y-0.5">
                <Label className="text-sm font-medium">Фильтр по части речи</Label>
                <p className="text-xs text-muted-foreground">
                  Выписать только определённые части речи
                </p>
              </div>
              <div 
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <Switch
                  checked={preferences.filterByPartOfSpeech}
                  onCheckedChange={(checked) =>
                    updatePreference("filterByPartOfSpeech", checked)
                  }
                />
              </div>
            </div>

            {preferences.filterByPartOfSpeech && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-3"
              >
                <div className="flex flex-wrap gap-2">
                  {partOfSpeechOptions.map((pos) => (
                    <Badge
                      key={pos.value}
                      variant={
                        preferences.partsOfSpeech.includes(pos.value)
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => togglePartOfSpeech(pos.value)}
                    >
                      {pos.label}
                    </Badge>
                  ))}
                </div>

                {showCustomInput && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                  >
                    <Input
                      placeholder="Например: междометия, причастия..."
                      value={preferences.customPartOfSpeech}
                      onChange={(e) =>
                        updatePreference("customPartOfSpeech", e.target.value)
                      }
                      className="mt-2"
                    />
                  </motion.div>
                )}
              </motion.div>
            )}
          </div>

          <div className="border-t pt-4">
            {/* Special wishes */}
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-primary" />
                Особые пожелания
              </Label>
              <p className="text-xs text-muted-foreground">
                Дополнительные инструкции для AI (например: "глаголы связанные с приёмом пищи")
              </p>
              <Textarea
                placeholder="Опишите, какие слова вы хотите извлечь..."
                value={preferences.specialWishes}
                onChange={(e) => updatePreference("specialWishes", e.target.value)}
                className="min-h-[80px] resize-none"
              />
            </div>
          </div>
        </motion.div>
      </CollapsibleContent>
      </Collapsible>
    </div>
  );
});

AnalysisPreferences.displayName = "AnalysisPreferences";

export const defaultAnalysisPreferences: AnalysisPreferencesData = {
  useBaseForm: true,
  extractAllWords: false,
  filterByDifficulty: false,
  difficultyLevels: [],
  filterByPartOfSpeech: false,
  partsOfSpeech: [],
  customPartOfSpeech: "",
  specialWishes: "",
};
