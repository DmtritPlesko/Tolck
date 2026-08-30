import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Puzzle, Trophy, RotateCcw, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { GameCorrectionButton, type GameCorrection } from "@/components/learning/GameCorrectionButton";
import { useAuth } from "@/hooks/useAuth";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";

import { supabase } from "@/integrations/supabase/client";
import { streakService } from "@/services/streakService";
import { xpReward, calculateLevel } from "@/lib/xpSystem";
import { textsMatch } from "@/lib/textUtils";
import {
  getGridForCount, generateChallenge,
  type PuzzlePieceData,
} from "@/lib/puzzleShapes";
import { PuzzlePieceGrid } from "@/components/courses/games/PuzzlePieceGrid";
import { PuzzleChallengePanel } from "@/components/courses/games/PuzzleChallengePanel";
import { PuzzleDifficultySelector, type PuzzleDifficulty } from "@/components/courses/games/PuzzleDifficultySelector";

interface Word { id: string; word: string; translation: string; }

interface PuzzleGameProps {
  courseId: string;
  courseTitle: string;
  words: Word[];
  coverImageUrl?: string;
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  correction?: GameCorrection | null;
}

export function PuzzleGame({ courseId, courseTitle, words, coverImageUrl, renderTrigger, onClose, correction }: PuzzleGameProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();
  

  const [isOpen, setIsOpen] = useState(!renderTrigger);
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>(4);
  const [pieces, setPieces] = useState<PuzzlePieceData[]>([]);
  const [activePieceIndex, setActivePieceIndex] = useState<number | null>(null);
  const [userInput, setUserInput] = useState("");
  const [showError, setShowError] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [score, setScore] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);

  const gameWords = useMemo(() => {
    const shuffled = [...words].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(difficulty, shuffled.length));
  }, [words, difficulty]);

  const grid = useMemo(() => getGridForCount(gameWords.length), [gameWords.length]);

  const initGame = useCallback(() => {
    const newPieces: PuzzlePieceData[] = gameWords.slice(0, grid.total).map((word, index) => {
      const challenge = generateChallenge(word.word);
      return { index, word, challengeType: challenge.type, solved: false, scrambledDisplay: challenge.display };
    });
    setPieces(newPieces);
    setActivePieceIndex(null);
    setUserInput("");
    setIsComplete(false);
    setScore(0);
    setShowError(false);
  }, [gameWords, grid.total]);

  useEffect(() => { if (isOpen && gameStarted && gameWords.length > 0) initGame(); }, [isOpen, gameStarted, initGame]);

  const solvedCount = pieces.filter((p) => p.solved).length;
  const activePiece = activePieceIndex !== null ? pieces[activePieceIndex] : null;

  const handleStartGame = () => {
    setGameStarted(true);
  };

  const handleChangeDifficulty = (d: PuzzleDifficulty) => {
    setDifficulty(d);
    setGameStarted(false);
    setPieces([]);
    setIsComplete(false);
    setScore(0);
  };

  const handleSubmit = () => {
    if (activePieceIndex === null) return;
    const piece = pieces[activePieceIndex];
    if (!piece) return;
    if (textsMatch(userInput, piece.word.word)) {
      onCorrectAnswer();
      setScore((s) => s + 1);
      setPieces((prev) => prev.map((p) => p.index === activePieceIndex ? { ...p, solved: true } : p));
      setActivePieceIndex(null);
      setUserInput("");
      setShowError(false);
      if (solvedCount + 1 >= pieces.length) {
        setTimeout(() => { setIsComplete(true); onExerciseComplete(); saveProgress(); }, 600);
      }
    } else {
      onWrongAnswer();
      setShowError(true);
      setTimeout(() => setShowError(false), 1500);
    }
  };

  const saveProgress = async () => {
    if (!user) return;
    const xpEarned = xpReward("puzzle", { correct: score });
    try {
      const { data: profile } = await supabase.from("profiles").select("xp, level").eq("id", user.id).maybeSingle();
      if (profile) {
        const newXp = profile.xp + xpEarned;
        await supabase.from("profiles").update({ xp: newXp, level: calculateLevel(newXp) }).eq("id", user.id);
      }
      await streakService.recordActivity(user.id, { exerciseType: "puzzle", wordsCount: score, xpEarned });
    } catch (e) { console.error("Error saving puzzle progress:", e); }
  };

  const handleClose = () => { setIsOpen(false); setActivePieceIndex(null); setUserInput(""); setGameStarted(false); onClose?.(); };
  const xpEarned = xpReward("puzzle", { correct: score });

  if (renderTrigger && !isOpen) return <>{renderTrigger(() => setIsOpen(true))}</>;

  const gameContent = (
    <div className="relative flex flex-col h-full max-h-[90vh] overflow-hidden">
      <GameCorrectionButton correction={correction} />
      <Button
        variant="ghost"
        size="icon"
        onClick={handleClose}
        aria-label="Закрыть игру"
        className="absolute top-3 right-3 z-[60] h-11 w-11 rounded-full bg-black/70 backdrop-blur-sm text-white hover:text-white hover:bg-black/90 shadow-lg ring-2 ring-white/40"
      >
        <X className="w-5 h-5" />
      </Button>

      {/* Header */}
      <div className="flex items-center justify-between p-3 sm:p-4 pr-16 border-b bg-gradient-to-r from-emerald-500/5 via-teal-500/5 to-cyan-500/5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-sm">
            <Puzzle className="w-4 h-4 text-white" />
          </div>
          <h3 className="font-bold text-sm sm:text-base truncate">{courseTitle}</h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {gameStarted && !isComplete && (
            <Button variant="ghost" size="icon" onClick={() => { setGameStarted(false); setPieces([]); setScore(0); }} className="h-8 w-8" title="Сменить сложность">
              <RotateCcw className="w-4 h-4" />
            </Button>
          )}
          {gameStarted && (
            <Badge variant="secondary" className="text-xs font-bold">{solvedCount}/{pieces.length}</Badge>
          )}
        </div>
      </div>

      {/* Progress */}
      {gameStarted && (
        <div className="h-1.5 bg-muted">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500"
            animate={{ width: `${pieces.length > 0 ? (solvedCount / pieces.length) * 100 : 0}%` }}
            transition={{ type: "spring", stiffness: 100 }}
          />
        </div>
      )}

      {isComplete ? (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
          <motion.div animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.2, 1] }} transition={{ duration: 0.6 }}>
            <Trophy className="w-16 h-16 text-yellow-500" />
          </motion.div>
          <h2 className="text-2xl font-black">Пазл собран! 🎉</h2>
          <p className="text-muted-foreground">Решено {score} из {pieces.length} слов</p>
          <div className="flex items-center gap-2 text-lg font-bold text-primary">
            <Sparkles className="w-5 h-5" />+{xpEarned} XP
          </div>
          {coverImageUrl && (
            <motion.img initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}
              src={coverImageUrl} alt="Course cover" className="w-48 h-48 rounded-2xl object-cover shadow-xl mx-auto" />
          )}
          <div className="flex gap-3 mt-4">
            <Button variant="outline" onClick={() => { setGameStarted(false); setPieces([]); setIsComplete(false); }}>
              <RotateCcw className="w-4 h-4 mr-2" />Ещё раз
            </Button>
            <Button onClick={handleClose}>Закрыть</Button>
          </div>
        </motion.div>
      ) : !gameStarted ? (
        <div className="flex-1 overflow-y-auto">
          <div className="relative min-h-full flex flex-col items-center justify-center p-4 sm:p-6 gap-5 sm:gap-6 bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-emerald-950/40 dark:via-teal-950/40 dark:to-cyan-950/40">
            {/* Floating decorative puzzle pieces */}
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [0, 8, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-6 left-6 text-emerald-400/30 dark:text-emerald-500/20 hidden sm:block"
            >
              <Puzzle className="w-12 h-12" />
            </motion.div>
            <motion.div
              animate={{ y: [0, -8, 0], rotate: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
              className="absolute bottom-6 right-6 text-teal-400/30 dark:text-teal-500/20 hidden sm:block"
            >
              <Puzzle className="w-16 h-16" />
            </motion.div>

            {/* Hero with cover preview */}
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 200 }}
              className="flex flex-col items-center gap-3 text-center"
            >
              {coverImageUrl ? (
                <div className="relative">
                  <motion.img
                    src={coverImageUrl}
                    alt={courseTitle}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover shadow-xl ring-4 ring-white dark:ring-white/10"
                    animate={{ rotate: [-2, 2, -2] }}
                    transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                  />
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1, rotate: 360 }}
                    transition={{ delay: 0.3, type: "spring" }}
                    className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                  </motion.div>
                </div>
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-xl">
                  <Puzzle className="w-10 h-10 text-white" />
                </div>
              )}
              <div>
                <h2 className="text-xl sm:text-2xl font-black bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 bg-clip-text text-transparent">
                  Собери пазл!
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                  Разгадай слова и открой картинку
                </p>
              </div>
            </motion.div>

            {/* Difficulty selector */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="w-full flex flex-col items-center gap-3"
            >
              <p className="text-xs sm:text-sm font-bold text-foreground/70 uppercase tracking-wider">
                Выбери сложность
              </p>
              <PuzzleDifficultySelector selected={difficulty} onSelect={handleChangeDifficulty} />
            </motion.div>

            {/* CTA */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col items-center gap-2 w-full max-w-xs"
            >
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="w-full">
                <Button
                  onClick={handleStartGame}
                  size="lg"
                  variant="ghost"
                  className="w-full h-12 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-600 hover:via-teal-600 hover:to-cyan-600 text-white shadow-xl shadow-emerald-500/30 font-black text-base rounded-2xl"
                  disabled={words.length < 2}
                >
                  <Puzzle className="w-5 h-5 mr-2" />
                  Начать игру
                </Button>
              </motion.div>
              {words.length < 2 && (
                <p className="text-xs text-muted-foreground">Нужно минимум 2 слова</p>
              )}
              {words.length >= 2 && (
                <p className="text-[11px] text-muted-foreground">
                  Доступно слов: <span className="font-bold text-foreground">{words.length}</span>
                </p>
              )}
            </motion.div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-start">
            <div className="w-full sm:w-1/2 shrink-0">
              <PuzzlePieceGrid
                pieces={pieces}
                rows={grid.rows}
                cols={grid.cols}
                coverImageUrl={coverImageUrl}
                activePieceIndex={activePieceIndex}
                onPieceClick={(idx) => { setActivePieceIndex(idx); setUserInput(""); setShowError(false); }}
              />
            </div>
            <div className="w-full sm:w-1/2">
              <AnimatePresence mode="wait">
                {activePiece ? (
                  <PuzzleChallengePanel
                    piece={activePiece}
                    userInput={userInput}
                    onInputChange={setUserInput}
                    onSubmit={handleSubmit}
                    showError={showError}
                  />
                ) : (
                  <motion.div
                    key="hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center h-full min-h-[120px] text-center gap-3 p-4 border-2 border-dashed border-muted-foreground/20 rounded-2xl"
                  >
                    <Puzzle className="w-8 h-8 text-muted-foreground/40" />
                    <p className="text-muted-foreground text-sm">Нажми на фрагмент пазла,<br/>чтобы разгадать слово</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (renderTrigger) {
    return (
      <Dialog open={isOpen} onOpenChange={(o) => { if (!o) handleClose(); else setIsOpen(true); }}>
        <DialogContent className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-screen !rounded-none border-0 p-0 gap-0 overflow-hidden">{gameContent}</DialogContent>
      </Dialog>
    );
  }
  return gameContent;
}
