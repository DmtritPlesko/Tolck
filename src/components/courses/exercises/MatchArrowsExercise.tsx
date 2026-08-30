import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, RotateCcw, Link2, Trophy, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { itemsMatch } from "@/lib/textUtils";

interface MatchArrowsExerciseProps {
  settings: {
    pairs: Array<{
      left: string;
      right: string;
    }>;
  };
  onComplete?: (score: number, total: number) => void;
}

export function MatchArrowsExercise({ settings, onComplete }: MatchArrowsExerciseProps) {
  const [leftItems, setLeftItems] = useState<string[]>([]);
  const [rightItems, setRightItems] = useState<string[]>([]);
  const [connections, setConnections] = useState<Record<number, number>>({});
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [results, setResults] = useState<Record<number, boolean>>({});
  const [score, setScore] = useState(0);
  
  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete, onInteraction } = useExerciseSounds();

  const pairs = settings?.pairs || [];
  const progress = (Object.keys(connections).length / pairs.length) * 100;

  useEffect(() => {
    if (pairs.length > 0) {
      setLeftItems(pairs.map(p => p.left));
      const shuffled = [...pairs.map(p => p.right)].sort(() => Math.random() - 0.5);
      setRightItems(shuffled);
      setConnections({});
      setSelectedLeft(null);
      setShowResult(false);
      setResults({});
    }
  }, [settings]);

  const handleLeftClick = (index: number) => {
    if (showResult) return;
    onInteraction();
    setSelectedLeft(selectedLeft === index ? null : index);
  };

  const handleRightClick = (index: number) => {
    if (showResult || selectedLeft === null) return;
    
    onInteraction();
    const newConnections = { ...connections };
    
    Object.keys(newConnections).forEach(key => {
      if (newConnections[Number(key)] === index) {
        delete newConnections[Number(key)];
      }
    });
    
    newConnections[selectedLeft] = index;
    setConnections(newConnections);
    setSelectedLeft(null);
  };

  const removeConnection = (leftIdx: number) => {
    if (showResult) return;
    const newConnections = { ...connections };
    delete newConnections[leftIdx];
    setConnections(newConnections);
  };

  const checkAnswers = () => {
    const newResults: Record<number, boolean> = {};
    let correct = 0;

    Object.entries(connections).forEach(([leftIdx, rightIdx]) => {
      const leftItem = leftItems[Number(leftIdx)];
      const rightItem = rightItems[rightIdx];
      const isCorrect = pairs.some(p =>
        itemsMatch(p.left, leftItem) && itemsMatch(p.right, rightItem)
      );
      newResults[Number(leftIdx)] = isCorrect;
      if (isCorrect) correct++;
    });

    setResults(newResults);
    setScore(correct);
    setShowResult(true);

    if (correct === pairs.length) {
      onExerciseComplete();
      setTimeout(() => onComplete?.(correct, pairs.length), 1200);
    } else {
      onWrongAnswer();
      // Auto-reset wrong connections after a moment to allow retry
      setTimeout(() => {
        setConnections(prev => {
          const next: Record<number, number> = {};
          Object.entries(prev).forEach(([k, v]) => {
            if (newResults[Number(k)]) next[Number(k)] = v;
          });
          return next;
        });
        setShowResult(false);
        setResults({});
      }, 1800);
    }
  };

  const restart = () => {
    const shuffled = [...pairs.map(p => p.right)].sort(() => Math.random() - 0.5);
    setRightItems(shuffled);
    setConnections({});
    setSelectedLeft(null);
    setShowResult(false);
    setResults({});
    setScore(0);
  };

  if (pairs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Link2 className="w-12 h-12 mb-4 opacity-50" />
        <p>Нет пар для соединения</p>
      </div>
    );
  }

  const getItemStyle = (idx: number, isLeft: boolean) => {
    const isConnected = isLeft ? connections[idx] !== undefined : Object.values(connections).includes(idx);
    const leftIdx = isLeft ? idx : Object.entries(connections).find(([, v]) => v === idx)?.[0];
    const isCorrectConnection = leftIdx !== undefined && showResult ? results[Number(leftIdx)] : null;
    
    if (showResult && isConnected) {
      return isCorrectConnection
        ? "border-green-500 bg-gradient-to-r from-green-500/10 to-emerald-500/10 shadow-green-500/20"
        : "border-red-500 bg-gradient-to-r from-red-500/10 to-rose-500/10 shadow-red-500/20";
    }
    
    if (isLeft && selectedLeft === idx) {
      return "border-primary bg-primary/10 ring-2 ring-primary/30 shadow-primary/20";
    }
    
    if (isConnected) {
      return "border-primary/50 bg-primary/5";
    }
    
    if (!isLeft && selectedLeft !== null) {
      return "border-dashed border-primary/50 hover:border-primary hover:bg-primary/5";
    }
    
    return "border-border hover:border-primary/50 hover:shadow-lg";
  };

  const connectionColors = [
    "bg-blue-500",
    "bg-purple-500",
    "bg-amber-500",
    "bg-green-500",
    "bg-pink-500",
    "bg-cyan-500",
    "bg-orange-500",
    "bg-indigo-500",
  ];

  return (
    <div className="space-y-6 text-foreground">
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-full">
          <Link2 className="w-4 h-4 text-primary" />
          <span className="font-medium text-sm text-foreground">Соедините пары</span>
        </div>
        <Progress value={progress} className="h-2" />
        <p className="text-sm text-muted-foreground">
          Соединено: {Object.keys(connections).length} / {pairs.length}
        </p>
      </div>

      {/* Matching area */}
      <div className="grid grid-cols-[1fr_auto_1fr] gap-4 items-start">
        {/* Left column */}
        <div className="flex flex-col gap-3">
          {leftItems.map((item, idx) => {
            const connectionIdx = connections[idx];
            const colorClass = connectionIdx !== undefined ? connectionColors[idx % connectionColors.length] : "";
            
            return (
              <motion.button
                key={`left-${idx}`}
                whileHover={{ scale: showResult ? 1 : 1.02 }}
                whileTap={{ scale: showResult ? 1 : 0.98 }}
                onClick={() => handleLeftClick(idx)}
                className={`relative p-4 rounded-2xl border-2 text-left transition-all shadow-lg ${getItemStyle(idx, true)}`}
              >
                <span className="font-medium text-foreground">{item}</span>
                
                {connectionIdx !== undefined && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full ring-2 ring-white ${colorClass}`} />
                    {!showResult && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeConnection(idx);
                        }}
                        className="w-6 h-6 rounded-full bg-muted hover:bg-destructive/10 flex items-center justify-center transition-colors"
                      >
                        <Unlink className="w-3 h-3 text-muted-foreground hover:text-destructive" />
                      </button>
                    )}
                  </div>
                )}
                
                {showResult && connections[idx] !== undefined && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className={`absolute -right-2 -top-2 w-6 h-6 rounded-full flex items-center justify-center ${
                      results[idx] ? "bg-green-500" : "bg-red-500"
                    }`}
                  >
                    {results[idx] ? (
                      <CheckCircle2 className="w-4 h-4 text-white" />
                    ) : (
                      <XCircle className="w-4 h-4 text-white" />
                    )}
                  </motion.div>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Connection indicator */}
        <div className="flex flex-col items-center justify-center h-full py-4">
          <div className="w-px h-full bg-gradient-to-b from-transparent via-border to-transparent" />
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-3">
          {rightItems.map((item, idx) => {
            const connectedFrom = Object.entries(connections).find(([, v]) => v === idx);
            const leftIdx = connectedFrom ? Number(connectedFrom[0]) : null;
            const colorClass = leftIdx !== null ? connectionColors[leftIdx % connectionColors.length] : "";
            
            return (
              <motion.button
                key={`right-${idx}`}
                whileHover={{ scale: showResult ? 1 : 1.02 }}
                whileTap={{ scale: showResult ? 1 : 0.98 }}
                onClick={() => handleRightClick(idx)}
                className={`relative p-4 rounded-2xl border-2 text-left transition-all shadow-lg ${getItemStyle(idx, false)}`}
              >
                {leftIdx !== null && (
                  <span className={`absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full ring-2 ring-white ${colorClass}`} />
                )}
                <span className={`font-medium text-foreground ${leftIdx !== null ? "ml-7" : ""}`}>{item}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-center gap-3 sticky bottom-0 pt-4 pb-2 bg-gradient-to-t from-background via-background to-transparent -mx-6 px-6">
        {!showResult && (
          <Button
            onClick={checkAnswers}
            disabled={Object.keys(connections).length !== pairs.length}
            size="lg"
            variant="ghost"
            className="px-8 bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90 shadow-lg shadow-primary/25 text-white hover:text-white"
          >
            Проверить ({Object.keys(connections).length}/{pairs.length})
          </Button>
        )}
      </div>

      {/* Result */}
      {showResult && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="inline-flex items-center gap-3 px-6 py-4 bg-gradient-to-r from-slate-100 to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-2xl shadow-lg">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              score === pairs.length ? "bg-gradient-to-br from-amber-400 to-orange-500" : "bg-gradient-to-br from-slate-400 to-slate-500"
            }`}>
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <div className="text-left">
              <p className="text-sm text-muted-foreground">Результат</p>
              <p className="text-2xl font-bold">
                <span className={score === pairs.length ? "text-green-600" : score >= pairs.length / 2 ? "text-amber-600" : "text-red-600"}>
                  {score}
                </span>
                <span className="text-muted-foreground text-lg"> / {pairs.length}</span>
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
