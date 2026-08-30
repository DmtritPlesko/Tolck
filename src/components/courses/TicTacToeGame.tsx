import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Grid3X3, Trophy, Star, Sparkles, X, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useTicTacToeGameSounds } from "@/hooks/useTicTacToeGameSounds";
import { useAchievements } from "@/hooks/useAchievements";
import { GameCorrectionButton, type GameCorrection } from "@/components/learning/GameCorrectionButton";
import { useAuth } from "@/hooks/useAuth";

import { supabase } from "@/integrations/supabase/client";
import { streakService } from "@/services/streakService";
import { cn } from "@/lib/utils";
import { xpReward, calculateLevel } from "@/lib/xpSystem";
import { textsMatch } from "@/lib/textUtils";
import capybaraHappyAsset from "@/assets/games/capybara-happy-new.png.asset.json";
const capybaraHappy = capybaraHappyAsset.url;
import capybaraSurprised from "@/assets/games/capybara-surprised-aligned.png";
import capybaraSad from "@/assets/games/capybara-sad-aligned.png";
import capybaraMenu from "@/assets/games/capybara-tictactoe-menu.png.asset.json";
import tictactoeBg from "@/assets/games/tictactoe-bg.jpg.asset.json";

interface Word {
  id: string;
  word: string;
  translation: string;
}

interface CellData {
  word: Word;
  displayText: string;
  expectedAnswer: string;
  mark: "X" | "O" | null;
}

interface TicTacToeGameProps {
  courseId: string;
  courseTitle: string;
  words: Word[];
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  autoOpen?: boolean;
  correction?: GameCorrection | null;
}

type GameResult = "win" | "lose" | "draw" | null;
type DisplayMode = "word" | "translation" | "mixed";

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const WINNING_COMBINATIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
  [0, 4, 8], [2, 4, 6], // Diagonals
];

export const TicTacToeGame = ({ courseId, courseTitle, words, renderTrigger, onClose, autoOpen, correction }: TicTacToeGameProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { checkAndAwardAchievements } = useAchievements();
  
  const { startMusic, stopMusic, playPlace, playCorrect, playWrong, playWin, playLose, playDraw, playThinking } = useTicTacToeGameSounds();

  const [isOpen, setIsOpen] = useState(false);
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameover">("menu");
  const [cells, setCells] = useState<CellData[]>([]);
  const [playerMark, setPlayerMark] = useState<"X" | "O">("X");
  const [currentTurn, setCurrentTurn] = useState<"X" | "O">("X");
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [userInput, setUserInput] = useState("");
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<GameResult>(null);
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [displayMode, setDisplayMode] = useState<DisplayMode>("word");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(null);
  const [capybaraMood, setCapybaraMood] = useState<"happy" | "surprised" | "sad">("happy");
  const [shakeInput, setShakeInput] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const moodTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiMark = playerMark === "X" ? "O" : "X";
  const capybaraImage = capybaraMood === "happy" ? capybaraHappy : capybaraMood === "surprised" ? capybaraSurprised : capybaraSad;

  // Helper to set mood with auto-reset for temporary moods
  const setTemporaryMood = useCallback((mood: "surprised", duration: number = 2000) => {
    if (moodTimeoutRef.current) {
      clearTimeout(moodTimeoutRef.current);
    }
    setCapybaraMood(mood);
    moodTimeoutRef.current = setTimeout(() => {
      setCapybaraMood("happy");
    }, duration);
  }, []);

  // Cleanup mood timeout on unmount
  useEffect(() => {
    return () => {
      if (moodTimeoutRef.current) {
        clearTimeout(moodTimeoutRef.current);
      }
    };
  }, []);

  const initializeGame = useCallback(() => {
    const selectedWords = shuffleArray(words).slice(0, 9);
    
    // Fill with duplicates if not enough words
    while (selectedWords.length < 9) {
      selectedWords.push(words[Math.floor(Math.random() * words.length)]);
    }

    const newCells: CellData[] = selectedWords.map((word) => {
      const showWord = displayMode === "word" || (displayMode === "mixed" && Math.random() > 0.5);
      return {
        word,
        displayText: showWord ? word.word : word.translation,
        expectedAnswer: showWord ? word.translation : word.word,
        mark: null,
      };
    });

    setCells(newCells);
    setSelectedCell(null);
    setUserInput("");
    setResult(null);
    setWinningLine(null);
    setScore(0);
    
    // Randomly assign X or O to player
    const randomMark = Math.random() > 0.5 ? "X" : "O";
    setPlayerMark(randomMark);
    setCurrentTurn("X"); // X always goes first
  }, [words, displayMode]);

  const checkWinner = useCallback((boardCells: CellData[]): { winner: "X" | "O" | null; line: number[] | null } => {
    for (const combo of WINNING_COMBINATIONS) {
      const [a, b, c] = combo;
      if (
        boardCells[a].mark &&
        boardCells[a].mark === boardCells[b].mark &&
        boardCells[a].mark === boardCells[c].mark
      ) {
        return { winner: boardCells[a].mark, line: combo };
      }
    }
    return { winner: null, line: null };
  }, []);

  const checkDraw = useCallback((boardCells: CellData[]): boolean => {
    return boardCells.every((cell) => cell.mark !== null);
  }, []);

  const getAvailableCells = useCallback((boardCells: CellData[]): number[] => {
    return boardCells.reduce<number[]>((acc, cell, idx) => {
      if (cell.mark === null) acc.push(idx);
      return acc;
    }, []);
  }, []);

  // Minimax AI algorithm
  const minimax = useCallback((
    boardCells: CellData[],
    depth: number,
    isMaximizing: boolean,
    alpha: number,
    beta: number
  ): number => {
    const { winner } = checkWinner(boardCells);
    
    if (winner === aiMark) return 10 - depth;
    if (winner === playerMark) return depth - 10;
    if (checkDraw(boardCells)) return 0;

    const availableCells = getAvailableCells(boardCells);

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const idx of availableCells) {
        const newBoard = [...boardCells];
        newBoard[idx] = { ...newBoard[idx], mark: aiMark };
        const evalScore = minimax(newBoard, depth + 1, false, alpha, beta);
        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const idx of availableCells) {
        const newBoard = [...boardCells];
        newBoard[idx] = { ...newBoard[idx], mark: playerMark };
        const evalScore = minimax(newBoard, depth + 1, true, alpha, beta);
        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }, [aiMark, playerMark, checkWinner, checkDraw, getAvailableCells]);

  const getBestMove = useCallback((boardCells: CellData[]): number => {
    const availableCells = getAvailableCells(boardCells);
    
    // Add some randomness for variety (50% chance to make suboptimal move — +20% over baseline 30%)
    if (Math.random() < 0.5 && availableCells.length > 1) {
      return availableCells[Math.floor(Math.random() * availableCells.length)];
    }

    let bestScore = -Infinity;
    let bestMove = availableCells[0];

    for (const idx of availableCells) {
      const newBoard = [...boardCells];
      newBoard[idx] = { ...newBoard[idx], mark: aiMark };
      const score = minimax(newBoard, 0, false, -Infinity, Infinity);
      if (score > bestScore) {
        bestScore = score;
        bestMove = idx;
      }
    }

    return bestMove;
  }, [aiMark, getAvailableCells, minimax]);

  const makeAiMove = useCallback((currentCells: CellData[]) => {
    setIsAiThinking(true);
    playThinking();

    setTimeout(() => {
      const bestMove = getBestMove(currentCells);
      
      const newCells = [...currentCells];
      newCells[bestMove] = { ...newCells[bestMove], mark: aiMark };
      setCells(newCells);
      playPlace(aiMark === "X");

      const { winner, line } = checkWinner(newCells);
      if (winner) {
        setWinningLine(line);
        setResult("lose");
        playLose();
        stopMusic();
      } else if (checkDraw(newCells)) {
        setResult("draw");
        playDraw();
        stopMusic();
      } else {
        setCurrentTurn(playerMark);
      }

      setIsAiThinking(false);
    }, 800);
  }, [aiMark, playerMark, getBestMove, checkWinner, checkDraw, playPlace, playThinking, playLose, playDraw, stopMusic]);

  const handleCellClick = useCallback((index: number) => {
    if (cells[index].mark !== null || currentTurn !== playerMark || isAiThinking || result) return;
    
    setSelectedCell(index);
    
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  }, [cells, currentTurn, playerMark, isAiThinking, result]);

  const handleSubmitAnswer = useCallback(() => {
    if (selectedCell === null || !userInput.trim()) return;

    const cell = cells[selectedCell];
    const isCorrect = textsMatch(userInput.trim(), cell.expectedAnswer);

    if (isCorrect) {
      playCorrect();
      setShowFeedback("correct");
      setTemporaryMood("surprised", 2000);

      const newCells = [...cells];
      newCells[selectedCell] = { ...newCells[selectedCell], mark: playerMark };
      setCells(newCells);

      setScore((prev) => prev + 100);

      const { winner, line } = checkWinner(newCells);
      if (winner) {
        setWinningLine(line);
        setResult("win");
        setCapybaraMood("sad");
        playWin();
        stopMusic();
      } else if (checkDraw(newCells)) {
        setResult("draw");
        setCapybaraMood("happy");
        playDraw();
        stopMusic();
      } else {
        // Hand turn to AI — the useEffect on currentTurn will trigger makeAiMove.
        // Do NOT call makeAiMove here as well, or the AI places twice
        // ("wandering mark" bug).
        setCurrentTurn(aiMark);
      }

      setTimeout(() => setShowFeedback(null), 500);
      setSelectedCell(null);
      setUserInput("");
    } else {
      // Wrong answer: shake the input, give the player another try.
      // The cell is NOT awarded to the AI — they keep their turn.
      playWrong();
      setShowFeedback("wrong");
      setShakeInput(true);
      setTimeout(() => setShakeInput(false), 500);
      setTimeout(() => setShowFeedback(null), 500);
      setUserInput("");
      // Keep selectedCell focused so the user can retype.
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [selectedCell, userInput, cells, playerMark, aiMark, checkWinner, checkDraw, playCorrect, playWrong, playWin, playDraw, stopMusic, setTemporaryMood]);

  const startGame = useCallback(() => {
    initializeGame();
    setGameState("playing");
    setCapybaraMood("happy");
    startMusic();
  }, [initializeGame, startMusic]);

  // AI makes first move if AI is X
  useEffect(() => {
    if (gameState === "playing" && currentTurn === aiMark && !isAiThinking && !result) {
      makeAiMove(cells);
    }
  }, [gameState, currentTurn, aiMark, isAiThinking, result, cells, makeAiMove]);

  const endGame = useCallback(async () => {
    if (user && result) {
      const xpEarned = xpReward("tictactoe", { result, score });
      
      const { data: profile } = await supabase
        .from("profiles")
        .select("xp, level")
        .eq("id", user.id)
        .single();

      if (profile) {
        const newXp = profile.xp + xpEarned;
        const newLevel = calculateLevel(newXp);

        await supabase
          .from("profiles")
          .update({ xp: newXp, level: newLevel })
          .eq("id", user.id);
      }

      await streakService.recordActivity(user.id, {
        exerciseType: "tictactoe",
        wordsCount: cells.filter(c => c.mark === playerMark).length,
        xpEarned,
      });

      await checkAndAwardAchievements(user.id);
    }
    
    setGameState("gameover");
  }, [user, result, score, cells, playerMark, checkAndAwardAchievements]);

  useEffect(() => {
    if (result) {
      setTimeout(() => endGame(), 1500);
    }
  }, [result, endGame]);

  // Stop music when component unmounts or dialog closes
  useEffect(() => {
    if (!isOpen) {
      stopMusic();
    }
    return () => {
      stopMusic();
    };
  }, [isOpen, stopMusic]);

  const closeGame = useCallback(() => {
    stopMusic();
    setIsOpen(false);
    setGameState("menu");
    onClose?.();
  }, [stopMusic, onClose]);

  const handleOpen = () => {
    if (words.length < 9) {
      toast({
        title: "Недостаточно слов",
        description: "Для игры нужно минимум 9 слов",
        variant: "destructive",
      });
      return;
    }
    setIsOpen(true);
  };

  useEffect(() => {
    if (autoOpen) handleOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  return (
    <>
      {renderTrigger ? (
        renderTrigger(handleOpen)
      ) : autoOpen ? null : (
        <Button
          onClick={(e) => {
            e.stopPropagation();
            handleOpen();
          }}
          size="sm"
          className="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white gap-1 shadow-lg shadow-amber-500/25"
        >
          <Grid3X3 className="w-4 h-4" />
          Крестики-нолики
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={(o) => { if (!o) closeGame(); else setIsOpen(true); }}>
        <DialogContent className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-screen !rounded-none p-0 overflow-hidden border-stone-300">
          {/* Magical library background */}
          <div
            className="absolute inset-0 bg-cover bg-center pointer-events-none"
            style={{ backgroundImage: `url(${tictactoeBg.url})` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30 pointer-events-none" />

          <GameCorrectionButton correction={correction} />
          <Button
            variant="ghost"
            size="icon"
            onClick={closeGame}
            aria-label="Закрыть игру"
            className="absolute top-3 right-3 z-[60] h-11 w-11 rounded-full bg-black/70 backdrop-blur-sm text-white hover:text-white hover:bg-black/90 shadow-lg ring-2 ring-white/40"
          >
            <X className="w-5 h-5" />
          </Button>

          <div className="relative w-full h-full flex flex-col">
            <AnimatePresence mode="wait">
              {/* Menu Screen */}
              {gameState === "menu" && (
                <motion.div
                  key="menu"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 flex flex-col items-center justify-center z-20 p-6"
                >
                  <img
                    src={capybaraMenu.url}
                    alt="Капибара"
                    className="w-[13rem] h-[13rem] sm:w-[16rem] sm:h-[16rem] object-contain drop-shadow-2xl mb-4"
                  />
                  
                  <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-emerald-300 to-green-300 mb-3 drop-shadow-lg">
                    КРЕСТИКИ-НОЛИКИ
                  </h2>
                  <p className="text-white/90 mb-2 text-lg font-medium drop-shadow-md">{courseTitle}</p>
                  <p className="text-white/70 text-sm mb-6 text-center max-w-md drop-shadow-md">
                    Переведи слово, чтобы поставить свой знак!
                    <br />
                    <span className="text-amber-300 font-semibold drop-shadow">Сразись с Капибарой и учи слова!</span>
                  </p>

                  {/* Display mode selector */}
                  <div className="flex gap-2 mb-6">
                    {(["word", "translation", "mixed"] as const).map((mode) => (
                      <Button
                        key={mode}
                        onClick={() => setDisplayMode(mode)}
                        variant={displayMode === mode ? "default" : "outline"}
                        size="sm"
                        className={cn(
                          displayMode === mode 
                            ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md border-0"
                            : "border-white/40 text-white/90 hover:bg-white/20 bg-white/10 backdrop-blur-sm"
                        )}
                      >
                        {mode === "word" && "Слова"}
                        {mode === "translation" && "Перевод"}
                        {mode === "mixed" && "Смешано"}
                      </Button>
                    ))}
                  </div>
                  
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={startGame}
                      size="lg"
                      className="bg-gradient-to-r from-teal-500 via-emerald-500 to-green-500 hover:from-teal-600 hover:via-emerald-600 hover:to-green-600 text-white font-bold text-xl px-10 py-7 gap-3 shadow-xl shadow-teal-500/30 rounded-2xl border-0"
                    >
                      <Sparkles className="w-6 h-6" />
                      НАЧАТЬ ИГРУ
                    </Button>
                  </motion.div>
                  
                  <Button
                    onClick={closeGame}
                    className="mt-6 bg-black/50 backdrop-blur-sm text-white hover:bg-black/70 border border-white/20 font-semibold shadow-md"
                  >
                    Закрыть
                  </Button>
                </motion.div>
              )}

              {/* Game Screen */}
              {gameState === "playing" && (
                <motion.div
                  key="playing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="relative flex flex-col h-full p-4 overflow-hidden"
                >
                  {/* Large capybara anchored behind the game, not participating in layout */}
                  <div className="pointer-events-none absolute left-[-1rem] bottom-[-1rem] z-0 block w-[12rem] h-[12rem] sm:left-[-0.5rem] sm:bottom-[-1rem] sm:w-[18.5rem] sm:h-[18.5rem] lg:left-4 lg:bottom-0 lg:w-[22rem] lg:h-[22rem]">
                    <img
                      src={capybaraImage}
                      alt="Капибара"
                      className="absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-2xl"
                    />
                  </div>

                  {/* HUD */}
                  <div className="relative z-30 flex items-center justify-between mb-3">

                    <div className="flex items-center gap-3">
                      <div className="bg-white/80 backdrop-blur-sm rounded-full px-4 py-2 flex items-center gap-2 border border-stone-200 shadow-sm">
                        <span className="text-stone-500 text-sm font-medium">Ты:</span>
                        {playerMark === "X" ? (
                          <X className="w-5 h-5 text-teal-600" strokeWidth={3} />
                        ) : (
                          <Circle className="w-5 h-5 text-orange-500" strokeWidth={3} />
                        )}
                      </div>
                      
                      {/* (Mobile mini-mascot removed — the large capybara is now visible on mobile too.) */}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="bg-white/80 backdrop-blur-sm rounded-full px-5 py-2 flex items-center gap-2 border border-stone-200 shadow-sm">
                        <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
                        <span className="text-stone-800 font-bold text-xl">{score}</span>
                      </div>
                    </div>
                  </div>

                  {/* Turn indicator */}
                  <div className="relative z-30 text-center mb-1 sm:mb-3">

                    <span className={cn(
                      "inline-block px-4 py-1.5 rounded-full text-base sm:text-lg font-bold bg-white/90 backdrop-blur-sm border border-stone-200 shadow-md",
                      currentTurn === playerMark ? "text-teal-700" : "text-orange-600"
                    )}>
                      {currentTurn === playerMark ? "Твой ход — выбери ячейку!" : "Ход Капибары..."}
                    </span>
                  </div>

                  {/* Game Grid with Column/Row Headers */}
                  <div className="relative z-20 flex-1 flex items-start sm:items-center justify-end pr-4 sm:pr-8 lg:pr-14 pt-1 sm:pt-0">
                    <div className="flex flex-col">
                      {/* Column headers A, B, C */}
                      <div className="flex ml-10 mb-2">
                        {["A", "B", "C"].map((letter) => (
                          <div key={letter} className="w-24 sm:w-28 text-center">
                            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-stone-200 shadow text-xl font-extrabold text-teal-700">{letter}</span>
                          </div>
                        ))}
                      </div>
                      
                      {/* Grid with row numbers */}
                      <div className="flex">
                        {/* Row numbers 1, 2, 3 */}
                        <div className="flex flex-col justify-around mr-3">
                          {[1, 2, 3].map((num) => (
                            <div key={num} className="h-24 sm:h-28 flex items-center justify-center">
                              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm border border-stone-200 shadow text-xl font-extrabold text-orange-600">{num}</span>
                            </div>
                          ))}
                        </div>
                        
                        {/* Main grid */}
                        <div className="bg-white rounded-2xl shadow-lg border-2 border-stone-300 overflow-hidden">
                          <div className="grid grid-cols-3">
                            {cells.map((cell, index) => {
                              const row = Math.floor(index / 3);
                              const col = index % 3;
                              return (
                                <motion.button
                                  key={index}
                                  onClick={() => handleCellClick(index)}
                                  disabled={cell.mark !== null || currentTurn !== playerMark || isAiThinking || !!result}
                                  className={cn(
                                    "relative w-24 h-24 sm:w-28 sm:h-28 transition-all",
                                    "flex items-center justify-center p-2",
                                    // Grid lines
                                    col < 2 && "border-r-2 border-stone-800",
                                    row < 2 && "border-b-2 border-stone-800",
                                    // Interactive states
                                    cell.mark === null && currentTurn === playerMark && !isAiThinking
                                      ? "hover:bg-amber-50 cursor-pointer"
                                      : "",
                                    selectedCell === index && "bg-teal-100 ring-2 ring-teal-500 ring-inset",
                                    winningLine?.includes(index) && "bg-green-100"
                                  )}
                                  whileHover={cell.mark === null && currentTurn === playerMark ? { scale: 1.02 } : {}}
                                  whileTap={cell.mark === null && currentTurn === playerMark ? { scale: 0.98 } : {}}
                                >
                                  {cell.mark ? (
                                    <motion.div
                                      initial={{ scale: 0, rotate: -180 }}
                                      animate={{ scale: 1, rotate: 0 }}
                                      transition={{ type: "spring", stiffness: 200 }}
                                    >
                                      {cell.mark === "X" ? (
                                        <X className="w-14 h-14 text-teal-600" strokeWidth={3} />
                                      ) : (
                                        <Circle className="w-12 h-12 text-orange-500" strokeWidth={3} />
                                      )}
                                    </motion.div>
                                  ) : (
                                    <span className="text-stone-700 text-sm font-medium text-center leading-tight break-words px-1">
                                      {cell.displayText}
                                    </span>
                                  )}
                                </motion.button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Answer input */}
                  <AnimatePresence>
                    {selectedCell !== null && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 20 }}
                        className="mt-4 p-4 bg-white/90 backdrop-blur-sm rounded-xl border border-teal-200 shadow-lg"
                      >
                        <p className="text-stone-600 text-sm mb-2">
                          Переведи: <span className="font-bold text-teal-700">{cells[selectedCell]?.displayText}</span>
                        </p>
                        <motion.div
                          className="flex gap-2"
                          animate={shakeInput ? { x: [0, -10, 10, -8, 8, -4, 4, 0] } : { x: 0 }}
                          transition={{ duration: 0.5 }}
                        >
                          <Input
                            ref={inputRef}
                            value={userInput}
                            onChange={(e) => setUserInput(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleSubmitAnswer()}
                            placeholder="Введи перевод..."
                            className={cn(
                              "flex-1 bg-white text-stone-800 placeholder:text-stone-400 transition-colors",
                              shakeInput ? "border-red-500 ring-2 ring-red-300" : "border-stone-300"
                            )}
                            autoComplete="off"
                          />
                          <Button
                            onClick={handleSubmitAnswer}
                            disabled={!userInput.trim()}
                            className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold"
                          >
                            Ответить
                          </Button>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Feedback */}
                  <AnimatePresence>
                    {showFeedback && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        className={cn(
                          "fixed inset-0 flex items-center justify-center pointer-events-none z-50",
                        )}
                      >
                        <div className={cn(
                          "w-24 h-24 rounded-full flex items-center justify-center shadow-2xl",
                          showFeedback === "correct" ? "bg-green-500" : "bg-red-500"
                        )}>
                          <span className="text-5xl text-white font-black">
                            {showFeedback === "correct" ? "✓" : "✗"}
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}

              {/* Game Over Screen */}
              {gameState === "gameover" && (
                <motion.div
                  key="gameover"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 flex flex-col items-center justify-center z-20 p-6"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", delay: 0.2 }}
                    className="mb-6"
                  >
                    {result === "win" ? (
                      <>
                        <Trophy className="w-20 h-20 text-amber-500 drop-shadow-lg" />
                        <motion.img
                          src={capybaraSad}
                          alt="Грустная капибара"
                          className="w-[13rem] h-[13rem] sm:w-[16rem] sm:h-[16rem] object-contain -mt-4"
                          animate={{ y: [0, 5, 0] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        />
                      </>
                    ) : result === "draw" ? (
                      <>
                        <Grid3X3 className="w-16 h-16 text-stone-400" strokeWidth={2} />
                        <motion.img
                          src={capybaraHappy}
                          alt="Капибара"
                          className="w-[13rem] h-[13rem] sm:w-[16rem] sm:h-[16rem] object-contain"
                        />
                      </>
                    ) : (
                      <motion.img
                        src={capybaraHappy}
                        alt="Капибара победила"
                        className="w-[13rem] h-[13rem] sm:w-[16rem] sm:h-[16rem] object-contain"
                        animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
                        transition={{ duration: 1.5, repeat: Infinity }}
                      />
                    )}
                  </motion.div>

                  <h2 className={cn(
                    "text-4xl font-black mb-3 drop-shadow-lg",
                    result === "win" && "text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-orange-300",
                    result === "draw" && "text-white/90",
                    result === "lose" && "text-amber-300"
                  )}>
                    {result === "win" && "ПОБЕДА!"}
                    {result === "draw" && "НИЧЬЯ"}
                    {result === "lose" && "КАПИБАРА ПОБЕДИЛА!"}
                  </h2>

                  <div className="bg-black/50 backdrop-blur-sm rounded-2xl p-6 mb-6 min-w-64 border border-white/20 shadow-lg">
                    <div className="flex items-center justify-center gap-3">
                      <Star className="w-8 h-8 text-amber-400 fill-amber-400" />
                      <span className="text-3xl font-bold text-white">{score}</span>
                      <span className="text-white/70">очков</span>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={startGame}
                      className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-bold px-6 border-0"
                    >
                      <Sparkles className="w-5 h-5 mr-2" />
                      Ещё раз
                    </Button>
                    <Button
                      onClick={closeGame}
                      className="bg-black/50 backdrop-blur-sm text-white hover:bg-black/70 border border-white/20 font-semibold shadow-md"
                    >
                      Закрыть
                    </Button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
