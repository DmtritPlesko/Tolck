import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Circle, Grid3X3, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { textsMatch } from "@/lib/textUtils";
import capybaraHappyAsset from "@/assets/games/capybara-happy-new.png.asset.json";
import capybaraSurprised from "@/assets/games/capybara-surprised-aligned.png";
import capybaraSad from "@/assets/games/capybara-sad-aligned.png";
import tictactoeBg from "@/assets/games/tictactoe-bg.jpg.asset.json";

const capybaraHappy = capybaraHappyAsset.url;

/**
 * TicTacToeInline — the REAL TicTacToe playing screen (grid, capybara,
 * translate-to-place, minimax AI) rendered inline in a bounded parent.
 * No fullscreen Dialog, no Supabase, no sounds. Used by the homepage
 * "Try it yourself" widget.
 */

export interface TTTWord {
  id: string;
  word: string;
  translation: string;
}

interface Cell {
  word: TTTWord;
  displayText: string;
  expectedAnswer: string;
  mark: "X" | "O" | null;
}

type Result = "win" | "lose" | "draw" | null;

const WINS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

interface Props {
  words: TTTWord[];
  /** Fires when the game reaches a terminal state, after brief celebration. */
  onEnd?: (result: Exclude<Result, null>, score: number) => void;
  /** Delay before calling onEnd (ms). */
  endDelay?: number;
  /** Pre-seed the board (index → mark). Useful for scripted demos. */
  initialMarks?: Partial<Record<number, "X" | "O">>;
  /** Force who the human plays as. Defaults to random. */
  playerMark?: "X" | "O";
}

export function TicTacToeInline({
  words,
  onEnd,
  endDelay = 1400,
  initialMarks,
  playerMark: forcedPlayerMark,
}: Props) {
  const playerMark = useMemo<"X" | "O">(
    () => forcedPlayerMark ?? (Math.random() > 0.5 ? "X" : "O"),
    [forcedPlayerMark]
  );
  const aiMark: "X" | "O" = playerMark === "X" ? "O" : "X";

  const initialCells = useMemo<Cell[]>(() => {
    const picked = shuffle(words).slice(0, 9);
    while (picked.length < 9 && words.length) picked.push(words[picked.length % words.length]);
    return picked.map((w, i) => ({
      word: w,
      displayText: w.word,
      expectedAnswer: w.translation,
      mark: (initialMarks?.[i] as "X" | "O" | undefined) ?? null,
    }));
  }, [words, initialMarks]);

  const [cells, setCells] = useState<Cell[]>(initialCells);
  const [currentTurn, setCurrentTurn] = useState<"X" | "O">("X");
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [userInput, setUserInput] = useState("");
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<Result>(null);
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(null);
  const [capybaraMood, setCapybaraMood] = useState<"happy" | "surprised" | "sad">("happy");
  const [shakeInput, setShakeInput] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const moodTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const capybaraImage = capybaraMood === "happy" ? capybaraHappy : capybaraMood === "surprised" ? capybaraSurprised : capybaraSad;

  const setMoodTemporarily = useCallback((m: "surprised", ms = 1500) => {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    setCapybaraMood(m);
    moodTimer.current = setTimeout(() => setCapybaraMood("happy"), ms);
  }, []);

  const checkWinner = useCallback((b: Cell[]) => {
    for (const [a, c, d] of WINS) {
      if (b[a].mark && b[a].mark === b[c].mark && b[a].mark === b[d].mark) {
        return { winner: b[a].mark as "X" | "O", line: [a, c, d] };
      }
    }
    return { winner: null as "X" | "O" | null, line: null as number[] | null };
  }, []);

  const isDraw = (b: Cell[]) => b.every((c) => c.mark !== null);
  const available = (b: Cell[]) => b.reduce<number[]>((a, c, i) => (c.mark === null ? [...a, i] : a), []);

  // Minimax with alpha-beta
  const minimax = useCallback(function m(b: Cell[], depth: number, maxi: boolean, alpha: number, beta: number): number {
    const { winner } = checkWinner(b);
    if (winner === aiMark) return 10 - depth;
    if (winner === playerMark) return depth - 10;
    if (isDraw(b)) return 0;
    const avail = available(b);
    if (maxi) {
      let best = -Infinity;
      for (const i of avail) {
        const nb = [...b];
        nb[i] = { ...nb[i], mark: aiMark };
        const v = m(nb, depth + 1, false, alpha, beta);
        best = Math.max(best, v);
        alpha = Math.max(alpha, v);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const i of avail) {
        const nb = [...b];
        nb[i] = { ...nb[i], mark: playerMark };
        const v = m(nb, depth + 1, true, alpha, beta);
        best = Math.min(best, v);
        beta = Math.min(beta, v);
        if (beta <= alpha) break;
      }
      return best;
    }
  }, [aiMark, playerMark, checkWinner]);

  const bestMove = useCallback((b: Cell[]) => {
    const avail = available(b);
    if (avail.length === 0) return -1;
    // Slight randomness so it's not perfect
    if (Math.random() < 0.4 && avail.length > 1) {
      return avail[Math.floor(Math.random() * avail.length)];
    }
    let bs = -Infinity, mv = avail[0];
    for (const i of avail) {
      const nb = [...b];
      nb[i] = { ...nb[i], mark: aiMark };
      const s = minimax(nb, 0, false, -Infinity, Infinity);
      if (s > bs) { bs = s; mv = i; }
    }
    return mv;
  }, [aiMark, minimax]);

  const finalize = useCallback((r: Exclude<Result, null>) => {
    setResult(r);
    if (r === "win") setCapybaraMood("sad");
    if (r === "lose") setCapybaraMood("happy");
    if (onEnd) setTimeout(() => onEnd(r, score + (r === "win" ? 100 : 0)), endDelay);
  }, [onEnd, endDelay, score]);

  const makeAiMove = useCallback((current: Cell[]) => {
    setIsAiThinking(true);
    setTimeout(() => {
      const mv = bestMove(current);
      if (mv < 0) { setIsAiThinking(false); return; }
      const nb = [...current];
      nb[mv] = { ...nb[mv], mark: aiMark };
      setCells(nb);
      const { winner, line } = checkWinner(nb);
      if (winner) {
        setWinningLine(line);
        finalize("lose");
      } else if (isDraw(nb)) {
        finalize("draw");
      } else {
        setCurrentTurn(playerMark);
      }
      setIsAiThinking(false);
    }, 700);
  }, [aiMark, playerMark, bestMove, checkWinner, finalize]);

  // Initial check: if the pre-seeded board already has a winner, handle it.
  useEffect(() => {
    const { winner, line } = checkWinner(initialCells);
    if (winner) {
      setWinningLine(line);
      finalize(winner === playerMark ? "win" : "lose");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // AI plays when it's its turn
  useEffect(() => {
    if (!result && currentTurn === aiMark && !isAiThinking) {
      makeAiMove(cells);
    }
  }, [currentTurn, aiMark, result, isAiThinking, cells, makeAiMove]);

  const handleCellClick = (i: number) => {
    if (cells[i].mark !== null || currentTurn !== playerMark || isAiThinking || result) return;
    setSelectedCell(i);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const submitAnswer = () => {
    if (selectedCell === null || !userInput.trim()) return;
    const cell = cells[selectedCell];
    if (textsMatch(userInput.trim(), cell.expectedAnswer)) {
      setShowFeedback("correct");
      setMoodTemporarily("surprised");
      const nb = [...cells];
      nb[selectedCell] = { ...nb[selectedCell], mark: playerMark };
      setCells(nb);
      setScore((s) => s + 100);
      const { winner, line } = checkWinner(nb);
      if (winner) {
        setWinningLine(line);
        finalize("win");
      } else if (isDraw(nb)) {
        finalize("draw");
      } else {
        setCurrentTurn(aiMark);
      }
      setSelectedCell(null);
      setUserInput("");
      setTimeout(() => setShowFeedback(null), 500);
    } else {
      setShowFeedback("wrong");
      setShakeInput(true);
      setTimeout(() => setShakeInput(false), 500);
      setTimeout(() => setShowFeedback(null), 500);
      setUserInput("");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  return (
    <div className="absolute inset-0">
      {/* Magical library background */}
      <div
        className="absolute inset-0 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: `url(${tictactoeBg.url})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30 pointer-events-none" />

      <div className="relative w-full h-full flex flex-col overflow-hidden p-3 sm:p-4">
        {/* Capybara anchored behind */}
        <div className="pointer-events-none absolute left-[calc(50%+3%)] -translate-x-1/2 bottom-[0.1rem] z-0 block w-[13rem] h-[13rem] sm:left-[calc(-3rem+3%)] sm:translate-x-0 sm:bottom-[-1.5rem] sm:w-[20.46rem] sm:h-[20.46rem] lg:w-[24.18rem] lg:h-[24.18rem]">
          <img
            src={capybaraImage}
            alt=""
            className="absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-2xl"
          />
        </div>

        {/* HUD */}
        <div className="relative z-30 flex items-center justify-between mb-2">
          <div className="bg-white/85 backdrop-blur-sm rounded-full px-3 py-1.5 flex items-center gap-2 border border-stone-200 shadow-sm">
            <span className="text-stone-500 text-xs font-medium">Ты:</span>
            {playerMark === "X" ? (
              <X className="w-4 h-4 text-teal-600" strokeWidth={3} />
            ) : (
              <Circle className="w-4 h-4 text-orange-500" strokeWidth={3} />
            )}
          </div>
          <div className="bg-white/85 backdrop-blur-sm rounded-full px-4 py-1.5 flex items-center gap-2 border border-stone-200 shadow-sm">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span className="text-stone-800 font-bold">{score}</span>
          </div>
        </div>

        {/* Turn indicator */}
        <div className="relative z-30 text-center mb-2">
          <span className={cn(
            "inline-block px-3 py-1 rounded-full text-sm font-bold bg-white/90 backdrop-blur-sm border border-stone-200 shadow",
            currentTurn === playerMark ? "text-teal-700" : "text-orange-600"
          )}>
            {result === "win" ? "ПОБЕДА!" :
             result === "lose" ? "Капибара выиграла" :
             result === "draw" ? "Ничья" :
             currentTurn === playerMark ? "Твой ход — выбери ячейку!" : "Ход Капибары..."}
          </span>
        </div>

        {/* Grid */}
        <div className="relative z-20 flex-none flex items-start justify-center mt-2 sm:flex-1 sm:pt-0 sm:items-center sm:justify-center sm:mt-0">
          <div className="bg-white rounded-2xl shadow-lg border-2 border-stone-300 overflow-hidden w-full aspect-square max-w-[21.5rem] sm:max-w-[18.5rem]">
            <div className="grid grid-cols-3 grid-rows-3 w-full h-full">
              {cells.map((cell, i) => {
                const row = Math.floor(i / 3);
                const col = i % 3;
                return (
                  <motion.button
                    key={i}
                    onClick={() => handleCellClick(i)}
                    disabled={cell.mark !== null || currentTurn !== playerMark || isAiThinking || !!result}
                    className={cn(
                      "relative w-full h-full transition-all flex items-center justify-center p-1",
                      col < 2 && "border-r-2 border-stone-800",
                      row < 2 && "border-b-2 border-stone-800",
                      cell.mark === null && currentTurn === playerMark && !isAiThinking && !result
                        ? "hover:bg-amber-50 cursor-pointer" : "",
                      selectedCell === i && "bg-teal-100 ring-2 ring-teal-500 ring-inset",
                      winningLine?.includes(i) && "bg-green-100"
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
                          <X className="w-12 h-12 sm:w-14 sm:h-14 text-teal-600" strokeWidth={3} />
                        ) : (
                          <Circle className="w-11 h-11 sm:w-12 sm:h-12 text-orange-500" strokeWidth={3} />
                        )}
                      </motion.div>
                    ) : (
                      <span className="text-stone-700 text-xs sm:text-sm font-medium text-center leading-tight break-words px-0.5">
                        {cell.displayText}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Answer input */}
        <AnimatePresence>
          {selectedCell !== null && !result && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="relative z-30 mt-3 p-3 bg-white/95 backdrop-blur-sm rounded-xl border border-teal-200 shadow-lg"
            >
              <p className="text-stone-600 text-xs mb-2">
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
                  onKeyDown={(e) => e.key === "Enter" && submitAnswer()}
                  placeholder="Введи перевод..."
                  className={cn(
                    "flex-1 h-9 bg-white text-stone-800 placeholder:text-stone-400 transition-colors",
                    shakeInput ? "border-red-500 ring-2 ring-red-300" : "border-stone-300"
                  )}
                  autoComplete="off"
                />
                <Button
                  onClick={submitAnswer}
                  disabled={!userInput.trim()}
                  size="sm"
                  className="bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-600 hover:to-emerald-600 text-white font-semibold"
                >
                  Ответить
                </Button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Feedback pop */}
        <AnimatePresence>
          {showFeedback && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-50"
            >
              <div className={cn(
                "w-20 h-20 rounded-full flex items-center justify-center shadow-2xl",
                showFeedback === "correct" ? "bg-green-500" : "bg-red-500"
              )}>
                <span className="text-4xl text-white font-black">
                  {showFeedback === "correct" ? "✓" : "✗"}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default TicTacToeInline;
