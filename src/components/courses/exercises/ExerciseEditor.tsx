import { useState, useEffect, useRef } from "react";

/**
 * Input that preserves raw text (including trailing/multiple spaces) while user types,
 * but exposes a cleaned string[] to the parent. Prevents cursor jumps when typing spaces.
 */
function WordArrayInput({
  value,
  onChange,
  placeholder,
}: {
  value: string[];
  onChange: (words: string[]) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState<string>(() => (value || []).join(" "));
  const lastEmittedRef = useRef<string>((value || []).join(" "));

  // Sync from outside only when the external value differs from what we last emitted
  useEffect(() => {
    const joined = (value || []).join(" ");
    if (joined !== lastEmittedRef.current) {
      setText(joined);
      lastEmittedRef.current = joined;
    }
  }, [value]);

  return (
    <Input
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const words = raw.split(/\s+/).filter(Boolean);
        lastEmittedRef.current = words.join(" ");
        onChange(words);
      }}
    />
  );
}
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  GripVertical,
  PenLine,
  ArrowUpDown,
  ArrowLeftRight,
  Languages,
  Keyboard,
  ListOrdered,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { resolveSortingCategory, syncSortingItemsWithCategoryRename } from "@/lib/sortingCategories";
import { CorrectSentenceButton } from "@/components/learning/CorrectSentenceButton";
import { ExerciseCorrectionBar } from "@/components/learning/ExerciseCorrectionBar";
import { extractCorrectableText } from "@/lib/correctionText";

interface ExerciseEditorProps {
  exerciseType: string;
  settings: Record<string, unknown>;
  onChange: (settings: Record<string, unknown>) => void;
  /** Used to attach corrections to the right language profile (resolved server-side when absent). */
  languageProfileId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  moduleId?: string | null;
  targetLanguage?: string | null;
}

interface SubEditorProps {
  settings: any;
  onChange: (s: any) => void;
  languageProfileId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
}

function CorrectionHint(props: {
  text: string;
  languageProfileId?: string | null;
  courseId?: string | null;
  lessonId?: string | null;
  exerciseType: string;
}) {
  if (!props.text?.trim()) return null;
  return (
    <CorrectSentenceButton
      variant="hint"
      originalText={props.text}
      languageProfileId={props.languageProfileId ?? null}
      courseId={props.courseId ?? null}
      lessonId={props.lessonId ?? null}
      exerciseType={props.exerciseType}
    />
  );
}

// Fill Blanks Editor
function FillBlanksEditor({ settings, onChange, languageProfileId, courseId, lessonId }: SubEditorProps) {
  const sentences = settings?.sentences || [];

  const addSentence = () => {
    onChange({
      ...settings,
      sentences: [...sentences, { text: "", answer: "", hint: "" }],
    });
  };

  const updateSentence = (index: number, field: string, value: string) => {
    const updated = [...sentences];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, sentences: updated });
  };

  const removeSentence = (index: number) => {
    onChange({
      ...settings,
      sentences: sentences.filter((_: any, i: number) => i !== index),
    });
  };

  const mode = settings?.mode === "choose" ? "choose" : "type";

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-base font-semibold">Вариант упражнения</Label>
        <Select value={mode} onValueChange={(v) => onChange({ ...settings, mode: v })}>
          <SelectTrigger className="mt-2">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="type">Ввод ответа вручную</SelectItem>
            <SelectItem value="choose">Выбор из вариантов</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground mt-1">
          {mode === "choose"
            ? "Ученик выбирает правильный ответ из нескольких вариантов (другие варианты берутся из ответов других предложений)."
            : "Ученик вводит правильный ответ в поле."}
        </p>
      </div>

      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Предложения с пропусками</Label>
        <Button size="sm" onClick={addSentence}>
          <Plus className="w-4 h-4 mr-1" /> Добавить
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Используйте ___ для обозначения пропуска в предложении
      </p>

      
      <div className="space-y-3">
        {sentences.map((sentence: any, index: number) => {
          const options: string[] = Array.isArray(sentence.options) ? sentence.options : [];
          const updateOption = (optIdx: number, value: string) => {
            const updated = [...sentences];
            const newOpts = [...options];
            newOpts[optIdx] = value;
            updated[index] = { ...updated[index], options: newOpts };
            onChange({ ...settings, sentences: updated });
          };
          const addOption = () => {
            const updated = [...sentences];
            updated[index] = { ...updated[index], options: [...options, ""] };
            onChange({ ...settings, sentences: updated });
          };
          const removeOption = (optIdx: number) => {
            const updated = [...sentences];
            updated[index] = {
              ...updated[index],
              options: options.filter((_, i) => i !== optIdx),
            };
            onChange({ ...settings, sentences: updated });
          };

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 border rounded-xl bg-card space-y-3"
            >
              <div className="flex items-start gap-2">
                <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                  {index + 1}.
                </span>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-1">
                    <Input
                      placeholder="Предложение с ___ вместо слова"
                      value={sentence.text || ""}
                      onChange={(e) => updateSentence(index, "text", e.target.value)}
                    />
                    <CorrectionHint
                      text={`${sentence.text || ""} [${sentence.answer || "?"}]`}
                      languageProfileId={languageProfileId}
                      courseId={courseId}
                      lessonId={lessonId}
                      exerciseType="fill_blanks"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Правильный ответ"
                      value={sentence.answer || ""}
                      onChange={(e) => updateSentence(index, "answer", e.target.value)}
                    />
                    <Input
                      placeholder="Подсказка (необязательно)"
                      value={sentence.hint || ""}
                      onChange={(e) => updateSentence(index, "hint", e.target.value)}
                    />
                  </div>

                  {mode === "choose" && (
                    <div className="space-y-2 pt-2 border-t">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-medium text-muted-foreground">
                          Варианты ответа (неправильные)
                        </Label>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={addOption}
                          className="h-7"
                        >
                          <Plus className="w-3 h-3 mr-1" /> Вариант
                        </Button>
                      </div>
                      {options.length === 0 && (
                        <p className="text-xs text-muted-foreground italic">
                          Если не указать, варианты будут взяты из ответов других предложений.
                        </p>
                      )}
                      {options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <Input
                            placeholder={`Неправильный вариант ${optIdx + 1}`}
                            value={opt}
                            onChange={(e) => updateOption(optIdx, e.target.value)}
                            className="h-9"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive h-8 w-8"
                            onClick={() => removeOption(optIdx)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => removeSentence(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// Sorting Editor
function SortingEditor({ settings, onChange }: { settings: any; onChange: (s: any) => void }) {
  const categories = settings?.categories || ["Категория 1", "Категория 2"];
  const items = (settings?.items || []).map((item: any) => ({
    ...item,
    category: resolveSortingCategory(item.category, categories) || categories[0],
  }));

  const addItem = () => {
    onChange({
      ...settings,
      items: [...items, { id: String(Date.now()), text: "", category: categories[0] }],
    });
  };

  const updateItem = (index: number, field: string, value: string) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, items: updated });
  };

  const removeItem = (index: number) => {
    onChange({
      ...settings,
      items: items.filter((_: any, i: number) => i !== index),
    });
  };

  const updateCategory = (index: number, value: string) => {
    const previousCategory = categories[index] || "";
    const updatedCategories = [...categories];
    updatedCategories[index] = value;
    const updatedItems = syncSortingItemsWithCategoryRename(items, previousCategory, value);
    onChange({ ...settings, items: updatedItems, categories: updatedCategories });
  };

  const addCategory = () => {
    onChange({
      ...settings,
      categories: [...categories, `Категория ${categories.length + 1}`],
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Label className="text-base font-semibold">Категории</Label>
        <div className="flex flex-wrap gap-2 mt-2">
          {categories.map((cat: string, index: number) => (
            <Input
              key={index}
              value={cat}
              onChange={(e) => updateCategory(index, e.target.value)}
              className="w-40"
            />
          ))}
          <Button variant="outline" size="sm" onClick={addCategory}>
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <Label className="text-base font-semibold">Элементы для сортировки</Label>
          <Button size="sm" onClick={addItem}>
            <Plus className="w-4 h-4 mr-1" /> Добавить
          </Button>
        </div>
        
        <div className="space-y-2">
          {items.map((item: any, index: number) => (
            <div key={item.id} className="flex items-center gap-2">
              <Input
                placeholder="Текст элемента"
                value={item.text || ""}
                onChange={(e) => updateItem(index, "text", e.target.value)}
                className="flex-1"
              />
              <select
                value={item.category || categories[0]}
                onChange={(e) => updateItem(index, "category", e.target.value)}
                className="h-10 px-3 rounded-md border bg-background"
              >
                {categories.map((cat: string) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                onClick={() => removeItem(index)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div>
        <Label>Инструкция для ученика</Label>
        <Input
          value={settings?.instruction || ""}
          onChange={(e) => onChange({ ...settings, instruction: e.target.value })}
          placeholder="Распределите элементы по категориям"
          className="mt-1"
        />
      </div>
    </div>
  );
}

// Match Arrows Editor
function MatchArrowsEditor({ settings, onChange }: { settings: any; onChange: (s: any) => void }) {
  const pairs = settings?.pairs || [];

  const addPair = () => {
    onChange({
      ...settings,
      pairs: [...pairs, { left: "", right: "" }],
    });
  };

  const updatePair = (index: number, side: "left" | "right", value: string) => {
    const updated = [...pairs];
    updated[index] = { ...updated[index], [side]: value };
    onChange({ ...settings, pairs: updated });
  };

  const removePair = (index: number) => {
    onChange({
      ...settings,
      pairs: pairs.filter((_: any, i: number) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Пары для соединения</Label>
        <Button size="sm" onClick={addPair}>
          <Plus className="w-4 h-4 mr-1" /> Добавить пару
        </Button>
      </div>
      
      <div className="space-y-2">
        <div className="grid grid-cols-[1fr,auto,1fr,auto] gap-2 text-sm font-medium text-muted-foreground px-1">
          <span>Слово</span>
          <span></span>
          <span>Перевод</span>
          <span></span>
        </div>
        
        {pairs.map((pair: any, index: number) => (
          <div key={index} className="grid grid-cols-[1fr,auto,1fr,auto] gap-2 items-center">
            <Input
              placeholder="Слово"
              value={pair.left || ""}
              onChange={(e) => updatePair(index, "left", e.target.value)}
            />
            <ArrowLeftRight className="w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Перевод"
              value={pair.right || ""}
              onChange={(e) => updatePair(index, "right", e.target.value)}
            />
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              onClick={() => removePair(index)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

// Translation Editor
function TranslationEditor({ settings, onChange, languageProfileId, courseId, lessonId }: SubEditorProps) {
  const sentences = settings?.sentences || [];

  const addSentence = () => {
    onChange({
      ...settings,
      sentences: [...sentences, { source: "", target: "" }],
    });
  };

  const updateSentence = (index: number, field: string, value: string) => {
    const updated = [...sentences];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, sentences: updated });
  };

  const removeSentence = (index: number) => {
    onChange({
      ...settings,
      sentences: sentences.filter((_: any, i: number) => i !== index),
    });
  };

  const swapLanguages = () => {
    const nextLang = {
      sourceLang: settings?.targetLang || "",
      targetLang: settings?.sourceLang || "",
    };
    const nextSentences = sentences.map((s: any) => ({
      ...s,
      source: s.target || "",
      target: s.source || "",
    }));
    onChange({ ...settings, ...nextLang, sentences: nextSentences });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[1fr,auto,1fr] gap-4 items-end">
        <div>
          <Label>Исходный язык</Label>
          <Input
            value={settings?.sourceLang || ""}
            onChange={(e) => onChange({ ...settings, sourceLang: e.target.value })}
            placeholder="Английский"
            className="mt-1"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={swapLanguages}
          title="Поменять языки местами"
          className="shrink-0 rounded-full"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </Button>
        <div>
          <Label>Целевой язык</Label>
          <Input
            value={settings?.targetLang || ""}
            onChange={(e) => onChange({ ...settings, targetLang: e.target.value })}
            placeholder="Русский"
            className="mt-1"
          />
        </div>
      </div>

      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Предложения для перевода</Label>
        <Button size="sm" onClick={addSentence}>
          <Plus className="w-4 h-4 mr-1" /> Добавить
        </Button>
      </div>
      
      <div className="space-y-3">
        {sentences.map((sentence: any, index: number) => (
          <div key={index} className="p-4 border rounded-xl bg-card space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                {index + 1}.
              </span>
              <div className="flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Исходное предложение</Label>
                    <CorrectionHint
                      text={sentence.source || ""}
                      languageProfileId={languageProfileId}
                      courseId={courseId}
                      lessonId={lessonId}
                      exerciseType="translation"
                    />
                  </div>
                  <Textarea
                    placeholder="Предложение на исходном языке"
                    value={sentence.source || ""}
                    onChange={(e) => updateSentence(index, "source", e.target.value)}
                    rows={2}
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Правильный перевод</Label>
                    <CorrectionHint
                      text={sentence.target || ""}
                      languageProfileId={languageProfileId}
                      courseId={courseId}
                      lessonId={lessonId}
                      exerciseType="translation"
                    />
                  </div>
                  <Textarea
                    placeholder="Перевод предложения"
                    value={sentence.target || ""}
                    onChange={(e) => updateSentence(index, "target", e.target.value)}
                    rows={2}
                  />
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                onClick={() => removeSentence(index)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Missing Letters Editor
function MissingLettersEditor({ settings, onChange }: { settings: any; onChange: (s: any) => void }) {
  const words = settings?.words || [];
  const hidePercentage = settings?.hidePercentage || 40;

  const addWord = () => {
    onChange({
      ...settings,
      words: [...words, { word: "", translation: "" }],
    });
  };

  const updateWord = (index: number, field: string, value: string) => {
    const updated = [...words];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, words: updated });
  };

  const removeWord = (index: number) => {
    onChange({
      ...settings,
      words: words.filter((_: any, i: number) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <Label>Процент скрытых букв: {hidePercentage}%</Label>
        <Slider
          value={[hidePercentage]}
          onValueChange={([v]) => onChange({ ...settings, hidePercentage: v })}
          min={20}
          max={80}
          step={10}
          className="mt-2"
        />
      </div>

      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Слова</Label>
        <Button size="sm" onClick={addWord}>
          <Plus className="w-4 h-4 mr-1" /> Добавить слово
        </Button>
      </div>
      
      <div className="space-y-2">
        {words.map((word: any, index: number) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              placeholder="Слово"
              value={word.word || ""}
              onChange={(e) => updateWord(index, "word", e.target.value)}
              className="flex-1"
            />
            <Input
              placeholder="Перевод (подсказка)"
              value={word.translation || ""}
              onChange={(e) => updateWord(index, "translation", e.target.value)}
              className="flex-1"
            />
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive"
              onClick={() => removeWord(index)}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

// Word Order Editor
function WordOrderEditor({ settings, onChange, languageProfileId, courseId, lessonId }: SubEditorProps) {
  const sentences = settings?.sentences || [];

  const addSentence = () => {
    onChange({
      ...settings,
      sentences: [...sentences, { correctOrder: [], translation: "" }],
    });
  };

  const updateSentence = (index: number, field: string, value: any) => {
    const updated = [...sentences];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, sentences: updated });
  };

  const removeSentence = (index: number) => {
    onChange({
      ...settings,
      sentences: sentences.filter((_: any, i: number) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Предложения</Label>
        <Button size="sm" onClick={addSentence}>
          <Plus className="w-4 h-4 mr-1" /> Добавить
        </Button>
      </div>

      {/* Filters for AI generation & playback */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border bg-muted/30">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Язык предложений</Label>
          <Select
            value={settings?.direction || "target"}
            onValueChange={(v) => onChange({ ...settings, direction: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="target">Изучаемый язык курса</SelectItem>
              <SelectItem value="native">Язык перевода</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Лишние слова (отвлекающие)</Label>
          <div className="flex items-center gap-3 h-10 px-3 rounded-md border bg-background">
            <Switch
              checked={!!settings?.includeDistractors}
              onCheckedChange={(v) => onChange({ ...settings, includeDistractors: v })}
            />
            <span className="text-sm text-muted-foreground">
              {settings?.includeDistractors ? "Добавлять для усложнения" : "Только нужные слова"}
            </span>
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Введите слова через пробел в правильном порядке. AI учтёт настройки выше при генерации.
      </p>

      
      <div className="space-y-3">
        {sentences.map((sentence: any, index: number) => (
          <div key={index} className="p-4 border rounded-xl bg-card space-y-2">
            <div className="flex items-start gap-2">
              <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                {index + 1}.
              </span>
              <div className="flex-1 space-y-2">
                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground">Предложение (слова через пробел)</Label>
                    <CorrectionHint
                      text={(sentence.correctOrder || []).join(" ")}
                      languageProfileId={languageProfileId}
                      courseId={courseId}
                      lessonId={lessonId}
                      exerciseType="word_order"
                    />
                  </div>
                  <WordArrayInput
                    placeholder="Я люблю учить языки"
                    value={sentence.correctOrder || []}
                    onChange={(words) => updateSentence(index, "correctOrder", words)}
                  />
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Перевод-подсказка</Label>
                  <Input
                    placeholder="I love learning languages"
                    value={sentence.translation || ""}
                    onChange={(e) => updateSentence(index, "translation", e.target.value)}
                  />
                </div>
                {sentence.correctOrder?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {sentence.correctOrder.map((word: string, i: number) => (
                      <Badge key={i} variant="secondary">{word}</Badge>
                    ))}
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                onClick={() => removeSentence(index)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Flashcards Editor
function FlashcardsEditor({ settings, onChange }: { settings: any; onChange: (s: any) => void }) {
  const cards = settings?.cards || [];

  const addCard = () => {
    onChange({
      ...settings,
      cards: [...cards, { word: "", translation: "", hint: "" }],
    });
  };

  const updateCard = (index: number, field: string, value: string) => {
    const updated = [...cards];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, cards: updated });
  };

  const removeCard = (index: number) => {
    onChange({
      ...settings,
      cards: cards.filter((_: any, i: number) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Карточки</Label>
        <Button size="sm" onClick={addCard}>
          <Plus className="w-4 h-4 mr-1" /> Добавить карточку
        </Button>
      </div>

      <div className="space-y-3">
        {cards.map((card: any, index: number) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 border rounded-xl bg-card space-y-3"
          >
            <div className="flex items-start gap-2">
              <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                {index + 1}.
              </span>
              <div className="flex-1 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Лицевая сторона</Label>
                    <Input
                      placeholder="Слово"
                      value={card.word || ""}
                      onChange={(e) => updateCard(index, "word", e.target.value)}
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Обратная сторона</Label>
                    <Input
                      placeholder="Перевод"
                      value={card.translation || ""}
                      onChange={(e) => updateCard(index, "translation", e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Подсказка (необязательно)</Label>
                  <Input
                    placeholder="Например, транскрипция или контекст"
                    value={card.hint || ""}
                    onChange={(e) => updateCard(index, "hint", e.target.value)}
                  />
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive"
                onClick={() => removeCard(index)}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        ))}
        {cards.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-6">
            Пока нет карточек. Нажмите «Добавить карточку», чтобы создать первую.
          </p>
        )}
      </div>
    </div>
  );
}

// Quiz Editor
function QuizEditor({ settings, onChange }: { settings: any; onChange: (s: any) => void }) {
  const questions = settings?.questions || [];

  const addQuestion = () => {
    onChange({
      ...settings,
      questions: [
        ...questions,
        { question: "", options: ["", "", "", ""], correct: "" },
      ],
    });
  };

  const updateQuestion = (index: number, field: string, value: any) => {
    const updated = [...questions];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, questions: updated });
  };

  const updateOption = (qIndex: number, oIndex: number, value: string) => {
    const updated = [...questions];
    const q = { ...updated[qIndex] };
    const opts = [...(q.options || [])];
    const prev = opts[oIndex];
    opts[oIndex] = value;
    q.options = opts;
    // Keep `correct` in sync if it pointed to the renamed option
    if (q.correct && q.correct === prev) {
      q.correct = value;
    }
    updated[qIndex] = q;
    onChange({ ...settings, questions: updated });
  };

  const addOption = (qIndex: number) => {
    const updated = [...questions];
    const opts = [...(updated[qIndex].options || [])];
    if (opts.length >= 6) return;
    opts.push("");
    updated[qIndex] = { ...updated[qIndex], options: opts };
    onChange({ ...settings, questions: updated });
  };

  const removeOption = (qIndex: number, oIndex: number) => {
    const updated = [...questions];
    const q = { ...updated[qIndex] };
    const removed = (q.options || [])[oIndex];
    q.options = (q.options || []).filter((_: any, i: number) => i !== oIndex);
    if (q.correct === removed) q.correct = "";
    updated[qIndex] = q;
    onChange({ ...settings, questions: updated });
  };

  const removeQuestion = (index: number) => {
    onChange({
      ...settings,
      questions: questions.filter((_: any, i: number) => i !== index),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Вопросы теста</Label>
        <Button size="sm" onClick={addQuestion}>
          <Plus className="w-4 h-4 mr-1" /> Добавить вопрос
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Отметьте правильный вариант, кликнув по кружку слева от него.
      </p>

      <div className="space-y-3">
        {questions.map((q: any, qIndex: number) => {
          const options: string[] = q.options || [];
          return (
            <motion.div
              key={qIndex}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 border rounded-xl bg-card space-y-3"
            >
              <div className="flex items-start gap-2">
                <span className="text-sm font-medium text-muted-foreground w-6 pt-2">
                  {qIndex + 1}.
                </span>
                <div className="flex-1 space-y-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Вопрос</Label>
                    <Textarea
                      placeholder="Например: Как переводится слово 'hello'?"
                      value={q.question || ""}
                      onChange={(e) => updateQuestion(qIndex, "question", e.target.value)}
                      rows={2}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Варианты ответа</Label>
                    {options.map((opt, oIndex) => {
                      const isCorrect = !!opt && q.correct === opt;
                      return (
                        <div key={oIndex} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQuestion(qIndex, "correct", opt)}
                            disabled={!opt}
                            className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                              isCorrect
                                ? "border-green-500 bg-green-500"
                                : "border-muted-foreground/40 hover:border-primary"
                            } ${!opt ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                            title={isCorrect ? "Правильный ответ" : "Отметить как правильный"}
                          >
                            {isCorrect && (
                              <div className="w-2 h-2 rounded-full bg-white" />
                            )}
                          </button>
                          <Input
                            placeholder={`Вариант ${oIndex + 1}`}
                            value={opt}
                            onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                            className={isCorrect ? "border-green-500/60" : ""}
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive shrink-0"
                            onClick={() => removeOption(qIndex, oIndex)}
                            disabled={options.length <= 2}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      );
                    })}
                    {options.length < 6 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => addOption(qIndex)}
                        className="mt-1"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Добавить вариант
                      </Button>
                    )}
                    {!q.correct && options.some(Boolean) && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 pt-1">
                        ⚠️ Не выбран правильный ответ
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => removeQuestion(qIndex)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          );
        })}
        {questions.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-6">
            Пока нет вопросов. Нажмите «Добавить вопрос», чтобы создать первый, или используйте «AI Генерация».
          </p>
        )}
      </div>
    </div>
  );
}

// Dialogue Choice Editor
function DialogueChoiceEditor({ settings, onChange, languageProfileId, courseId, lessonId }: SubEditorProps) {
  const items = settings?.items || [];

  const addItem = () => {
    onChange({
      ...settings,
      items: [
        ...items,
        {
          word: "",
          translation: "",
          question: "",
          word_in: "question",
          options: [
            { id: "A", text: "" },
            { id: "B", text: "" },
            { id: "C", text: "" },
          ],
          correct: "A",
          explanation: "",
        },
      ],
    });
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    onChange({ ...settings, items: updated });
  };

  const updateOption = (index: number, optIdx: number, value: string) => {
    const updated = [...items];
    const opts = [...(updated[index].options || [])];
    opts[optIdx] = { ...opts[optIdx], text: value };
    updated[index] = { ...updated[index], options: opts };
    onChange({ ...settings, items: updated });
  };

  const removeItem = (index: number) => {
    onChange({ ...settings, items: items.filter((_: any, i: number) => i !== index) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between sticky top-0 z-10 py-2 bg-card -mx-1 px-1">
        <Label className="text-base font-semibold">Диалоги</Label>
        <Button size="sm" onClick={addItem}>
          <Plus className="w-4 h-4 mr-1" /> Добавить
        </Button>
      </div>

      <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
        <Label className="text-sm font-medium shrink-0">Количество вопросов для AI-генерации</Label>
        <Input
          type="number"
          min={1}
          max={30}
          value={settings?.count ?? 5}
          onChange={(e) => {
            const n = parseInt(e.target.value, 10);
            const safe = Number.isFinite(n) ? Math.max(1, Math.min(30, n)) : 5;
            onChange({ ...settings, count: safe });
          }}
          className="w-24 h-9"
        />
        <span className="text-xs text-muted-foreground">от 1 до 30 (по умолчанию 5)</span>
      </div>

      <p className="text-sm text-muted-foreground">
        Реплика-вопрос и 3 варианта ответа. Только один — правильный.
      </p>

      <div className="space-y-3">
        {items.map((item: any, index: number) => {
          const options = item.options || [];
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 border rounded-xl bg-card space-y-3"
            >
              <div className="flex items-start gap-2">
                <span className="text-sm font-medium text-muted-foreground w-6 pt-2">{index + 1}.</span>
                <div className="flex-1 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Целевое слово"
                      value={item.word || ""}
                      onChange={(e) => updateItem(index, "word", e.target.value)}
                    />
                    <Input
                      placeholder="Перевод"
                      value={item.translation || ""}
                      onChange={(e) => updateItem(index, "translation", e.target.value)}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-xs text-muted-foreground">Реплика-вопрос</Label>
                      <CorrectionHint
                        text={item.question || ""}
                        languageProfileId={languageProfileId}
                        courseId={courseId}
                        lessonId={lessonId}
                        exerciseType="dialogue_choice"
                      />
                    </div>
                    <Textarea
                      placeholder="Do you like coffee?"
                      value={item.question || ""}
                      onChange={(e) => updateItem(index, "question", e.target.value)}
                      rows={2}
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Слово появляется в</Label>
                    <Select
                      value={item.word_in || "question"}
                      onValueChange={(v) => updateItem(index, "word_in", v)}
                    >
                      <SelectTrigger className="mt-1 h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="question">В вопросе</SelectItem>
                        <SelectItem value="answer">В ответе</SelectItem>
                        <SelectItem value="both">И там, и там</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Варианты (отметьте правильный)</Label>
                    {["A", "B", "C"].map((id, oIdx) => {
                      const opt = options[oIdx] || { id, text: "" };
                      const isCorrect = item.correct === id;
                      return (
                        <div key={id} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateItem(index, "correct", id)}
                            className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors ${
                              isCorrect
                                ? "border-green-500 bg-green-500"
                                : "border-muted-foreground/40 hover:border-primary"
                            }`}
                            title={isCorrect ? "Правильный" : "Отметить правильным"}
                          >
                            {isCorrect && <div className="w-2 h-2 rounded-full bg-white" />}
                          </button>
                          <span className="text-xs font-bold w-4">{id}</span>
                          <Input
                            placeholder={`Вариант ${id}`}
                            value={opt.text || ""}
                            onChange={(e) => updateOption(index, oIdx, e.target.value)}
                            className={isCorrect ? "border-green-500/60" : ""}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Объяснение (показывается после ответа)</Label>
                    <Textarea
                      placeholder="Почему этот ответ правильный, а другие — нет"
                      value={item.explanation || ""}
                      onChange={(e) => updateItem(index, "explanation", e.target.value)}
                      rows={2}
                    />
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => removeItem(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </motion.div>
          );
        })}
        {items.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-6">
            Пока нет диалогов. Добавьте вручную или используйте «AI Генерация».
          </p>
        )}
      </div>
    </div>
  );
}

export function ExerciseEditor({ exerciseType, settings, onChange, languageProfileId, courseId, lessonId, moduleId, targetLanguage }: ExerciseEditorProps) {
  const extra = { languageProfileId, courseId, lessonId };
  const renderEditor = () => {
    switch (exerciseType) {
      case "fill_blanks":
        return <FillBlanksEditor settings={settings} onChange={onChange} {...extra} />;
      case "sorting":
        return <SortingEditor settings={settings} onChange={onChange} />;
      case "match_arrows":
        return <MatchArrowsEditor settings={settings} onChange={onChange} />;
      case "translation":
        return <TranslationEditor settings={settings} onChange={onChange} {...extra} />;
      case "missing_letters":
        return <MissingLettersEditor settings={settings} onChange={onChange} />;
      case "word_order":
        return <WordOrderEditor settings={settings} onChange={onChange} {...extra} />;
      case "flashcards":
        return <FlashcardsEditor settings={settings} onChange={onChange} />;
      case "quiz":
        return <QuizEditor settings={settings} onChange={onChange} />;
      case "dialogue_choice":
        return <DialogueChoiceEditor settings={settings} onChange={onChange} {...extra} />;
      default:
        return (
          <div className="text-center text-muted-foreground py-8">
            Неизвестный тип упражнения
          </div>
        );
    }
  };

  return (
    <div className="space-y-4">
      {renderEditor()}
      <ExerciseCorrectionBar
        originalText={extractCorrectableText(exerciseType, settings)}
        exerciseType={exerciseType}
        languageProfileId={languageProfileId}
        targetLanguage={targetLanguage}
        courseId={courseId}
        moduleId={moduleId}
        lessonId={lessonId}
      />
    </div>
  );
}
