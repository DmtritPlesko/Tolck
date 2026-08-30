import { useState, useEffect, useRef, forwardRef } from "react";
import { motion } from "framer-motion";
import { Sparkles, Loader2, Plus, ListPlus, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { suggestTranslations } from "@/services/translationService";
import { useToast } from "@/hooks/use-toast";

interface TextInputProps {
  onSubmit: (text: string) => void;
  onDirectWords?: (words: Array<{ word: string; translation: string }>) => void;
  isLoading?: boolean;
  sourceLanguage?: string;
  sourceLanguageCode?: string;
}

const stripNumbering = (s: string) =>
  s.replace(/^\s*\d+\s*[.)\]\-–—:]?\s+/, "").trim();

const separatorRe = /^(.+?)\s*[-=—:\t]\s*(.*)$/;
// Detects "word -" (dash typed, translation still empty)
const danglingSepRe = /^(.+?)\s*[-=—:]\s*$/;

export const TextInput = forwardRef<HTMLDivElement, TextInputProps>(
  ({ onSubmit, onDirectWords, isLoading = false, sourceLanguage, sourceLanguageCode }, ref) => {
    const { toast } = useToast();
    const [text, setText] = useState("");
    const [wordsText, setWordsText] = useState("");
    const [mode, setMode] = useState<"text" | "words">("text");
    const [isTranslating, setIsTranslating] = useState(false);
    // Words whose translation was AI-suggested (not user-typed) — highlighted in preview.
    const [suggestedSet, setSuggestedSet] = useState<Set<string>>(new Set());
    const inFlightRef = useRef<Set<string>>(new Set());
    const debounceRef = useRef<number | null>(null);

    const handleSubmit = () => {
      if (text.trim()) onSubmit(text.trim());
    };

    const parseLines = (raw: string) =>
      raw.split("\n").map((r) => {
        const line = stripNumbering(r);
        if (!line) return null;
        const dangling = line.match(danglingSepRe);
        if (dangling && !line.match(/^(.+?)\s*[-=—:\t]\s*(.+)$/)) {
          return {
            word: stripNumbering(dangling[1]).trim(),
            translation: "",
            hasTranslation: false,
            hasSeparator: true,
          };
        }
        const m = line.match(separatorRe);
        if (m && m[2].trim()) {
          return {
            word: stripNumbering(m[1]).trim(),
            translation: m[2].trim(),
            hasTranslation: true,
            hasSeparator: true,
          };
        }
        return { word: line, translation: "", hasTranslation: false, hasSeparator: false };
      }).filter(Boolean) as Array<{
        word: string;
        translation: string;
        hasTranslation: boolean;
        hasSeparator: boolean;
      }>;

    const parsedLines = parseLines(wordsText);
    const wordCount = parsedLines.filter((p) => p.hasTranslation).length;
    const missingCount = parsedLines.filter((p) => !p.hasTranslation && p.word).length;

    // Fill translations into current text: replace lines that match "<word>" (dangling or bare)
    // whose lowercase key is in translationsMap.
    const applyTranslationsToText = (
      current: string,
      translationsMap: Map<string, string>,
      markSuggested: Set<string>,
    ) => {
      const updated = current
        .split("\n")
        .map((rawLine) => {
          const stripped = stripNumbering(rawLine);
          if (!stripped) return rawLine;
          // Skip if line already has a translation
          const full = stripped.match(/^(.+?)\s*[-=—:\t]\s*(.+)$/);
          if (full && full[2].trim()) return rawLine;
          const dangling = stripped.match(danglingSepRe);
          const word = (dangling ? dangling[1] : stripped).trim();
          const t = translationsMap.get(word.toLowerCase());
          if (t) {
            markSuggested.add(word.toLowerCase());
            return `${word} - ${t}`;
          }
          return rawLine;
        })
        .join("\n");
      return updated;
    };

    // Debounced auto-translate for dangling "word -" lines.
    useEffect(() => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(async () => {
        const danglings = parsedLines
          .filter((p) => p.hasSeparator && !p.hasTranslation && p.word)
          .map((p) => p.word)
          .filter((w) => {
            const key = w.toLowerCase();
            return !inFlightRef.current.has(key);
          });
        if (danglings.length === 0) return;
        danglings.forEach((w) => inFlightRef.current.add(w.toLowerCase()));
        try {
          const results = await suggestTranslations({
            words: danglings,
            sourceLanguage,
            sourceLanguageCode,
          });
          const map = new Map(
            results
              .filter((r) => r.translation)
              .map((r) => [r.word.trim().toLowerCase(), r.translation]),
          );
          if (map.size === 0) return;
          setWordsText((cur) => {
            const marks = new Set<string>();
            const next = applyTranslationsToText(cur, map, marks);
            if (marks.size > 0) {
              setSuggestedSet((prev) => {
                const merged = new Set(prev);
                marks.forEach((k) => merged.add(k));
                return merged;
              });
            }
            return next;
          });
        } catch (e) {
          console.error("auto-suggest translations failed", e);
        } finally {
          danglings.forEach((w) => inFlightRef.current.delete(w.toLowerCase()));
        }
      }, 700);
      return () => {
        if (debounceRef.current) window.clearTimeout(debounceRef.current);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wordsText, sourceLanguage, sourceLanguageCode]);

    // If user edits a suggested translation manually, drop it from the suggested set.
    useEffect(() => {
      if (suggestedSet.size === 0) return;
      const activeWords = new Set(
        parsedLines.filter((p) => p.hasTranslation).map((p) => p.word.toLowerCase()),
      );
      let changed = false;
      const next = new Set(suggestedSet);
      for (const k of suggestedSet) {
        if (!activeWords.has(k)) {
          next.delete(k);
          changed = true;
        }
      }
      if (changed) setSuggestedSet(next);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wordsText]);

    const handleDirectWords = async () => {
      if (!wordsText.trim() || !onDirectWords) return;

      // Auto-fill any remaining missing translations (words without translation)
      // before adding — user shouldn't have to click "Suggest" manually.
      const missingWords = parsedLines
        .filter((p) => !p.hasTranslation && p.word)
        .map((p) => p.word);

      let finalText = wordsText;
      if (missingWords.length > 0) {
        setIsTranslating(true);
        try {
          const results = await suggestTranslations({
            words: missingWords,
            sourceLanguage,
            sourceLanguageCode,
          });
          const map = new Map(
            results
              .filter((r) => r.translation)
              .map((r) => [r.word.trim().toLowerCase(), r.translation]),
          );
          if (map.size > 0) {
            const marks = new Set<string>();
            finalText = applyTranslationsToText(wordsText, map, marks);
            setWordsText(finalText);
            setSuggestedSet((prev) => {
              const merged = new Set(prev);
              marks.forEach((k) => merged.add(k));
              return merged;
            });
          }
        } catch (e) {
          console.error("submit auto-translate failed", e);
        } finally {
          setIsTranslating(false);
        }
      }

      const finalParsed = parseLines(finalText).filter((p) => p.hasTranslation);
      if (finalParsed.length > 0) {
        onDirectWords(
          finalParsed.map((p) => ({ word: p.word, translation: p.translation })),
        );
      }
    };

    return (
      <div ref={ref} className="space-y-4">
        <Tabs value={mode} onValueChange={(v) => setMode(v as "text" | "words")}>
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="text" className="gap-2">
              <Sparkles className="w-4 h-4" />
              AI-анализ текста
            </TabsTrigger>
            <TabsTrigger value="words" className="gap-2">
              <ListPlus className="w-4 h-4" />
              Ввод слов
            </TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="space-y-4">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Вставьте текст для анализа... (на любом языке)"
              className="min-h-[200px] text-base resize-none rounded-2xl border-2 focus:border-primary"
              disabled={isLoading}
            />

            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{text.length} символов</p>

              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Button
                  onClick={handleSubmit}
                  disabled={!text.trim() || isLoading}
                  className="btn-primary gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Анализирую...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      Анализировать с AI
                    </>
                  )}
                </Button>
              </motion.div>
            </div>
          </TabsContent>

          <TabsContent value="words" className="space-y-4">
            <div className="space-y-2">
              <Textarea
                value={wordsText}
                onChange={(e) => setWordsText(e.target.value)}
                placeholder={`Введите слова (по одному на строку).

Напишите слово, тире — и перевод подставится автоматически:
hello -
book -

Или сразу с переводом:
apple - яблоко
window = окно`}
                className="min-h-[200px] text-base resize-none rounded-2xl border-2 focus:border-primary font-mono"
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">
                Поставьте <code className="bg-muted px-1 rounded">-</code> после слова — перевод предложится автоматически. Разделители: <code className="bg-muted px-1 rounded">-</code> <code className="bg-muted px-1 rounded">=</code> <code className="bg-muted px-1 rounded">—</code> <code className="bg-muted px-1 rounded">:</code>. Переводы на русский.
              </p>
            </div>

            {parsedLines.length > 0 && (
              <div className="rounded-xl border bg-muted/30 p-3 space-y-1 max-h-48 overflow-y-auto">
                {parsedLines.map((p, idx) => {
                  const isSuggested = suggestedSet.has(p.word.toLowerCase());
                  return (
                    <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium truncate">{p.word}</span>
                      {p.hasTranslation ? (
                        <span
                          className={
                            isSuggested
                              ? "px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60 inline-flex items-center gap-1"
                              : "text-muted-foreground"
                          }
                        >
                          {isSuggested && <Sparkles className="w-3 h-3" />}
                          {p.translation}
                        </span>
                      ) : inFlightRef.current.has(p.word.toLowerCase()) || p.hasSeparator ? (
                        <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          подбираю…
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">— поставьте «-» после слова</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                {wordCount} с переводом
                {missingCount > 0 && (
                  <span className="text-amber-600 dark:text-amber-400"> · {missingCount} без перевода</span>
                )}
                {suggestedSet.size > 0 && (
                  <span className="text-primary"> · {suggestedSet.size} подсказано AI</span>
                )}
              </p>

              <div className="flex gap-2">
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={handleDirectWords}
                    disabled={
                      (wordCount === 0 && missingCount === 0) ||
                      isLoading ||
                      isTranslating ||
                      !onDirectWords
                    }
                    className="gap-2"
                  >
                    {isTranslating ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Подбираю переводы…
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-5 h-5" />
                        Добавить слова
                      </>
                    )}
                  </Button>
                </motion.div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    );
  },
);

TextInput.displayName = "TextInput";
