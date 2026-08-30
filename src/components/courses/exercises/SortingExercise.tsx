import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, Layers, Trophy, ArrowDownUp, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SortingItem {
  id: string;
  text: string;
  category: string;
}

interface SortingExerciseProps {
  settings: {
    items: SortingItem[];
    categories: string[];
    instruction?: string;
  };
  onComplete?: (score: number, total: number) => void;
}

// Color palette for categories
const CATEGORY_COLORS = [
  { gradient: "from-blue-500 to-cyan-500", light: "bg-blue-50 dark:bg-blue-900/20", border: "border-blue-400", tag: "bg-blue-500" },
  { gradient: "from-purple-500 to-pink-500", light: "bg-purple-50 dark:bg-purple-900/20", border: "border-purple-400", tag: "bg-purple-500" },
  { gradient: "from-amber-500 to-orange-500", light: "bg-amber-50 dark:bg-amber-900/20", border: "border-amber-400", tag: "bg-amber-500" },
  { gradient: "from-green-500 to-emerald-500", light: "bg-green-50 dark:bg-green-900/20", border: "border-green-400", tag: "bg-green-500" },
];

const DEFAULT_COLOR = { gradient: "from-gray-500 to-gray-600", light: "bg-gray-50 dark:bg-gray-900/20", border: "border-gray-400", tag: "bg-gray-500" };

const getCategoryColor = (idx: number) => {
  if (idx < 0) return DEFAULT_COLOR;
  return CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
};

export function SortingExercise({ settings, onComplete }: SortingExerciseProps) {
  const [items, setItems] = useState<SortingItem[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [score, setScore] = useState(0);

  // Normalize categories once
  const categories = (settings?.categories || []).map(c => c?.trim()).filter(Boolean);

  // Validate and normalize items on mount
  useEffect(() => {
    if (settings?.items?.length) {
      const cats = (settings.categories || []).map(c => c?.trim()).filter(Boolean);
      const validItems = settings.items
        .filter(item => item && item.id && item.text && item.category)
        .map((item, idx) => ({
          ...item,
          id: item.id || `item-${idx}`,
          category: item.category?.trim() || "",
        }));
      const shuffled = [...validItems].sort(() => Math.random() - 0.5);
      setItems(shuffled);
      setAssignments({});
      setSelectedItemId(null);
      setShowResult(false);
      setResults({});
      setScore(0);
    }
  }, [settings]);

  const handleItemClick = useCallback((itemId: string) => {
    if (showResult) return;
    setSelectedItemId(prev => prev === itemId ? null : itemId);
  }, [showResult]);

  const handleCategoryClick = useCallback((category: string) => {
    if (showResult) return;
    if (!selectedItemId) return;
    
    setAssignments(prev => ({
      ...prev,
      [selectedItemId]: category
    }));
    setSelectedItemId(null);
  }, [showResult, selectedItemId]);

  const normalize = (s: string) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");

  const checkAnswers = useCallback(() => {
    try {
      const newResults: Record<string, boolean> = {};
      let correct = 0;

      items.forEach((item) => {
        const assignedNorm = normalize(assignments[item.id] || "");
        const correctNorm = normalize(item.category || "");
        const isCorrect = assignedNorm === correctNorm ||
          categories.some(cat => normalize(cat) === assignedNorm && normalize(cat) === correctNorm);
        newResults[item.id] = isCorrect;
        if (isCorrect) correct++;
      });

      setResults(newResults);
      setScore(correct);
      setShowResult(true);

      if (correct === items.length) {
        setTimeout(() => onComplete?.(correct, items.length), 1200);
      } else {
        // Auto-reset wrong assignments after a moment to allow retry
        setTimeout(() => {
          setAssignments(prev => {
            const next = { ...prev };
            items.forEach(item => {
              if (!newResults[item.id]) delete next[item.id];
            });
            return next;
          });
          setShowResult(false);
          setResults({});
        }, 1800);
      }
    } catch (e) {
      console.error("SortingExercise checkAnswers error:", e);
    }
  }, [items, assignments, categories, onComplete]);

  const restart = useCallback(() => {
    if (!settings?.items?.length) return;
    const shuffled = [...settings.items].sort(() => Math.random() - 0.5);
    setItems(shuffled);
    setAssignments({});
    setSelectedItemId(null);
    setShowResult(false);
    setResults({});
    setScore(0);
  }, [settings]);

  const allAssigned = items.length > 0 && items.every(item => assignments[item.id]);

  if (!settings?.items?.length || !categories.length) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Layers className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет элементов для сортировки</p>
      </div>
    );
  }

  const percentage = items.length > 0 ? Math.round((score / items.length) * 100) : 0;

  return (
    <div className="space-y-5 text-foreground">
      {/* Instruction */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full">
          <ArrowDownUp className="w-4 h-4 text-primary" />
          <span className="font-medium text-sm">
            {settings.instruction || "Распределите слова по категориям"}
          </span>
        </div>
        {!showResult && (
          <p className="text-xs text-muted-foreground">
            👆 Нажмите на слово, затем выберите категорию
          </p>
        )}
      </div>

      {/* Category buttons */}
      <div className="flex gap-2 justify-center flex-wrap">
        {categories.map((cat, idx) => {
          const colors = getCategoryColor(idx);
          const isActive = selectedItemId !== null && !showResult;
          
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryClick(cat)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r ${colors.gradient} text-white font-semibold text-sm shadow-md transition-all ${
                isActive 
                  ? "scale-105 ring-2 ring-white/60 shadow-lg" 
                  : "opacity-60"
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white/25 flex items-center justify-center text-xs">
                {idx + 1}
              </span>
              {cat}
            </button>
          );
        })}
      </div>

      {/* Items list */}
      <div className="space-y-2">
        <AnimatePresence mode="popLayout">
          {items.map((item) => {
            const assignedCategory = assignments[item.id];
            const categoryIdx = assignedCategory ? categories.indexOf(assignedCategory) : -1;
            const colors = categoryIdx >= 0 ? getCategoryColor(categoryIdx) : null;
            const isSelected = selectedItemId === item.id;
            
            return (
              <motion.button
                key={item.id}
                type="button"
                layout
                onClick={() => handleItemClick(item.id)}
                disabled={showResult}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`w-full flex items-center gap-3 p-3.5 rounded-2xl text-left transition-all ${
                  showResult
                    ? results[item.id]
                      ? "border-2 border-green-400 bg-green-50 dark:bg-green-900/20"
                      : "border-2 border-red-400 bg-red-50 dark:bg-red-900/20"
                    : isSelected
                      ? "border-2 border-primary bg-primary/15 shadow-lg shadow-primary/10"
                      : assignedCategory && colors
                        ? `border-2 ${colors.border} ${colors.light}`
                        : "border border-transparent bg-card shadow-sm"
                } ${!showResult ? "cursor-pointer active:scale-[0.98]" : ""}`}
              >
                <span className="flex-1 font-medium text-base">{item.text}</span>
                
                {showResult && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                      results[item.id] ? "bg-green-500" : "bg-red-500"
                    }`}
                  >
                    {results[item.id] ? (
                      <CheckCircle2 className="w-4 h-4 text-white" />
                    ) : (
                      <XCircle className="w-4 h-4 text-white" />
                    )}
                  </motion.div>
                )}
                
                {assignedCategory && colors && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold text-white ${colors.tag} flex-shrink-0`}
                  >
                    {assignedCategory}
                  </motion.span>
                )}
                
                {!assignedCategory && !showResult && (
                  <span className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs text-muted-foreground flex-shrink-0">
                    ?
                  </span>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Actions */}
      <div className="flex justify-center gap-3 sticky bottom-0 pt-4 pb-2 bg-gradient-to-t from-background via-background to-transparent -mx-6 px-6">
        {!showResult && (
          <Button
            onClick={checkAnswers}
            size="lg"
            disabled={!allAssigned}
            variant="ghost"
            className="px-8 bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 shadow-lg shadow-primary/25 disabled:opacity-50 text-white hover:text-white"
          >
            {allAssigned ? "Проверить" : `Осталось: ${items.length - Object.keys(assignments).length}`}
          </Button>
        )}
      </div>

      {/* Result */}
      {showResult && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-4"
        >
          <div className="inline-flex items-center gap-3 px-6 py-4 bg-card rounded-2xl shadow-lg">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              percentage >= 80 ? "bg-gradient-to-br from-amber-400 to-orange-500" : "bg-gradient-to-br from-slate-400 to-slate-500"
            }`}>
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <div className="text-left">
              <p className="text-sm text-muted-foreground">Результат</p>
              <p className="text-2xl font-bold">
                <span className={percentage >= 80 ? "text-green-600" : percentage >= 50 ? "text-amber-600" : "text-red-600"}>
                  {score}
                </span>
                <span className="text-muted-foreground text-lg"> / {items.length}</span>
              </p>
            </div>
          </div>
          
          {percentage < 100 && (
            <div className="text-sm text-muted-foreground">
              <p className="mb-2">Правильные ответы:</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {items.filter(item => !results[item.id]).map(item => {
                  const correctIdx = categories.indexOf(item.category);
                  const colors = getCategoryColor(correctIdx);
                  return (
                    <span key={item.id} className="inline-flex items-center gap-1 px-2 py-1 bg-muted rounded-lg text-foreground text-xs">
                      {item.text} → <span className={`px-1.5 py-0.5 rounded text-white text-xs ${colors.tag}`}>{item.category}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
