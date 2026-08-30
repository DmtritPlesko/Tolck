import { motion } from "framer-motion";
import { ArrowRight, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getChallengeInfo, type PuzzlePieceData } from "@/lib/puzzleShapes";
import { cn } from "@/lib/utils";
import { useState } from "react";

interface PuzzleChallengePanelProps {
  piece: PuzzlePieceData;
  userInput: string;
  onInputChange: (value: string) => void;
  onSubmit: () => void;
  showError: boolean;
}

export function PuzzleChallengePanel({
  piece, userInput, onInputChange, onSubmit, showError,
}: PuzzleChallengePanelProps) {
  const info = getChallengeInfo(piece.challengeType);
  const [showHint, setShowHint] = useState(false);
  const hintText = piece.word.word.slice(0, Math.ceil(piece.word.word.length * 0.4)) + "…";

  return (
    <motion.div
      key={piece.index}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ type: "spring", stiffness: 300, damping: 26 }}
      className="bg-card border border-border rounded-2xl p-4 shadow-sm w-full"
    >
      {/* Task label */}
      <p className="text-xs font-semibold text-primary text-center mb-1">
        {info.icon} {info.label}
      </p>

      {/* Translation */}
      <p className="text-lg font-bold text-foreground text-center mb-3 leading-tight">
        {piece.word.translation}
      </p>

      {/* Challenge display */}
      <div className="flex flex-wrap gap-1 justify-center mb-3">
        {piece.scrambledDisplay.split("").map((char, i) => (
          <motion.span
            key={i}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.03 }}
            className={cn(
              "inline-flex items-center justify-center w-8 h-9 rounded-lg font-mono font-bold text-base",
              char === "_"
                ? "border-2 border-dashed border-primary/30 text-primary/40 bg-primary/5"
                : piece.challengeType === "anagram"
                  ? "bg-primary/10 border border-primary/20 text-foreground"
                  : "text-foreground bg-muted/60"
            )}
          >
            {char === "_" ? "·" : char}
          </motion.span>
        ))}
      </div>

      {/* Hint toggle */}
      <div className="flex justify-center mb-2">
        <Button
          variant="ghost" size="sm"
          className="h-7 gap-1 rounded-full px-3 text-xs"
          onClick={() => setShowHint(h => !h)}
        >
          <Lightbulb className={cn("w-3.5 h-3.5", showHint ? "text-amber-500" : "text-muted-foreground")} />
          Подсказка
        </Button>
      </div>

      {showHint && (
        <motion.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="text-center text-xs text-amber-600 dark:text-amber-400 mb-2 font-medium"
        >
          💡 {hintText}
        </motion.p>
      )}

      {/* Input */}
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex gap-2">
        <Input
          value={userInput}
          onChange={(e) => { onInputChange(e.target.value); setShowHint(false); }}
          placeholder="Введите слово..."
          autoFocus
          className={cn(
            "text-center text-base font-medium rounded-xl h-10",
            showError && "border-destructive ring-2 ring-destructive/30 animate-[shake_0.3s_ease-in-out]"
          )}
        />
        <Button type="submit" disabled={!userInput.trim()} className="rounded-xl h-10 px-4">
          <ArrowRight className="w-4 h-4" />
        </Button>
      </form>

      {showError && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-destructive text-xs text-center mt-1.5 font-medium"
        >
          Попробуй ещё раз!
        </motion.p>
      )}
    </motion.div>
  );
}
