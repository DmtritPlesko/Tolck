import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Puzzle, Star, Clock, RotateCcw, Trophy, Sparkles, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useMatchPairsGameSounds } from "@/hooks/useMatchPairsGameSounds";
import { useAchievements } from "@/hooks/useAchievements";
import { GameCorrectionButton, type GameCorrection } from "@/components/learning/GameCorrectionButton";
import { useAuth } from "@/hooks/useAuth";

import { supabase } from "@/integrations/supabase/client";
import { streakService } from "@/services/streakService";
import { cn } from "@/lib/utils";
import { xpReward, calculateLevel } from "@/lib/xpSystem";

interface Word {
  id: string;
  word: string;
  translation: string;
}

interface Card {
  id: string;
  pairId: string;
  text: string;
  type: "word" | "translation";
  isFlipped: boolean;
  isMatched: boolean;
  colorIndex: number;
}

interface MatchPairsGameProps {
  courseId: string;
  courseTitle: string;
  words: Word[];
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  autoOpen?: boolean;
  correction?: GameCorrection | null;
}

const CARD_COLORS = [
  "from-violet-500 to-purple-600",
  "from-blue-500 to-cyan-600",
  "from-emerald-500 to-teal-600",
  "from-orange-500 to-amber-600",
  "from-pink-500 to-rose-600",
  "from-indigo-500 to-blue-600",
];

const CARD_BACK_PATTERN = "from-slate-700 via-slate-600 to-slate-700";

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const CardText = ({ text }: { text: string }) => {
  const length = text.length;
  const words = text.split(/\s+/).filter(Boolean);
  const maxWordLength = Math.max(...words.map(w => w.length), 0);

  // Very long single words or heavy content — smallest text and break anywhere
  if (maxWordLength > 15 || length > 60) {
    return (
      <span className="text-white font-bold text-center break-all text-balance text-[10px] sm:text-xs leading-[1.15] line-clamp-5 w-full drop-shadow-md">
        {text}
      </span>
    );
  }

  // Medium words / longer phrases — compact but still readable
  if (maxWordLength > 11 || length > 25 || words.length > 4) {
    return (
      <span className="text-white font-bold text-center break-words hyphens-auto text-balance text-[10px] sm:text-xs md:text-sm leading-snug line-clamp-4 w-full drop-shadow-md">
        {text}
      </span>
    );
  }

  return (
    <span className="text-white font-bold text-center break-words hyphens-auto text-balance text-xs sm:text-base md:text-lg leading-snug line-clamp-3 w-full drop-shadow-md">
      {text}
    </span>
  );
};

export const MatchPairsGame = ({ courseId, courseTitle, words, renderTrigger, onClose, autoOpen, correction }: MatchPairsGameProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { checkAndAwardAchievements } = useAchievements();
  
  const { startMusic, stopMusic, playFlip, playMatch, playNoMatch } = useMatchPairsGameSounds();
  
  const [isOpen, setIsOpen] = useState(false);
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameover">("menu");
  const [cards, setCards] = useState<Card[]>([]);
  const [flippedCards, setFlippedCards] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [moves, setMoves] = useState(0);
  const [timer, setTimer] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("easy");
  
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalPairsRef = useRef(0);

  const getDifficultySettings = (diff: "easy" | "medium" | "hard") => {
    switch (diff) {
      case "easy": return { pairs: 4, cols: 4 };
      case "medium": return { pairs: 6, cols: 4 };
      case "hard": return { pairs: 8, cols: 4 };
    }
  };

  const initializeGame = useCallback(() => {
    const settings = getDifficultySettings(difficulty);
    const selectedWords = shuffleArray(words).slice(0, settings.pairs);
    totalPairsRef.current = selectedWords.length;

    const gameCards: Card[] = [];
    
    selectedWords.forEach((word, index) => {
      const colorIndex = index % CARD_COLORS.length;
      
      // Word card
      gameCards.push({
        id: `word-${word.id}`,
        pairId: word.id,
        text: word.word,
        type: "word",
        isFlipped: false,
        isMatched: false,
        colorIndex,
      });
      
      // Translation card
      gameCards.push({
        id: `trans-${word.id}`,
        pairId: word.id,
        text: word.translation,
        type: "translation",
        isFlipped: false,
        isMatched: false,
        colorIndex,
      });
    });

    setCards(shuffleArray(gameCards));
    setFlippedCards([]);
    setMatchedPairs(0);
    setMoves(0);
    setTimer(0);
    setScore(0);
    setCombo(0);
    setIsChecking(false);
  }, [words, difficulty]);

  const startGame = useCallback(() => {
    initializeGame();
    setGameState("playing");
    startMusic();
    
    // Start timer
    timerRef.current = setInterval(() => {
      setTimer(prev => prev + 1);
    }, 1000);
  }, [initializeGame, startMusic]);

  const endGame = useCallback(async (won: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    
    stopMusic();
    
    let finalScore = score;
    if (won) {
      playMatch(); // Victory sound
      // Bonus points for time
      const timeBonus = Math.max(0, 300 - timer) * 2;
      // Bonus for fewer moves
      const moveBonus = Math.max(0, 100 - moves) * 5;
      finalScore = score + timeBonus + moveBonus;
      setScore(finalScore);
    } else {
      playNoMatch(); // Game over sound
    }
    
    setGameState("gameover");
    
    // Record activity and update streak
    if (user) {
      const xpEarned = xpReward("match_pairs", { matchedPairs });
      
      // Update profile XP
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

      // Update streak and daily goals
      await streakService.recordActivity(user.id, {
        exerciseType: "match_pairs",
        wordsCount: matchedPairs,
        xpEarned: xpEarned,
      });

      await checkAndAwardAchievements(user.id);
    }
  }, [timer, moves, score, matchedPairs, stopMusic, playMatch, playNoMatch, user, checkAndAwardAchievements]);

  const handleCardClick = useCallback((cardId: string) => {
    if (isChecking) return;
    if (flippedCards.length >= 2) return;
    if (flippedCards.includes(cardId)) return;
    
    const card = cards.find(c => c.id === cardId);
    if (!card || card.isMatched) return;

    playFlip();


    // Flip the card
    setCards(prev => prev.map(c => 
      c.id === cardId ? { ...c, isFlipped: true } : c
    ));
    
    const newFlippedCards = [...flippedCards, cardId];
    setFlippedCards(newFlippedCards);

    // Check for match when two cards are flipped
    if (newFlippedCards.length === 2) {
      setMoves(prev => prev + 1);
      setIsChecking(true);
      
      const [firstId, secondId] = newFlippedCards;
      const firstCard = cards.find(c => c.id === firstId);
      const secondCard = cards.find(c => c.id === secondId);

      if (firstCard && secondCard && firstCard.pairId === secondCard.pairId) {
        // Match found!
        setTimeout(() => {
          playMatch();
          
          setCards(prev => prev.map(c => 
            c.pairId === firstCard.pairId 
              ? { ...c, isMatched: true } 
              : c
          ));
          
          const newCombo = combo + 1;
          setCombo(newCombo);
          const points = 100 + (newCombo * 25);
          setScore(prev => prev + points);
          
          setMatchedPairs(prev => {
            const newMatched = prev + 1;
            if (newMatched >= totalPairsRef.current) {
              setTimeout(() => endGame(true), 500);
            }
            return newMatched;
          });
          
          setFlippedCards([]);
          setIsChecking(false);
        }, 400);
      } else {
        // No match - flip back
        setTimeout(() => {
          playNoMatch();
          setCombo(0);
          
          setCards(prev => prev.map(c => 
            newFlippedCards.includes(c.id) && !c.isMatched
              ? { ...c, isFlipped: false } 
              : c
          ));
          
          setFlippedCards([]);
          setIsChecking(false);
        }, 1000);
      }
    }
  }, [cards, flippedCards, isChecking, combo, playFlip, playMatch, playNoMatch, endGame]);

  const closeGame = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopMusic();
    setIsOpen(false);
    setGameState("menu");
    onClose?.();
  }, [stopMusic, onClose]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const settings = getDifficultySettings(difficulty);

  const handleOpen = () => {
    if (words.length < 4) {
      toast({
        title: "Недостаточно слов",
        description: "Для игры нужно минимум 4 слова",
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
          className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white gap-1 shadow-lg shadow-emerald-500/25"
        >
          <Puzzle className="w-4 h-4" />
          Пары
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={(o) => { if (!o) closeGame(); else setIsOpen(true); }}>
        <DialogContent className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-screen !rounded-none p-0 overflow-hidden bg-gradient-to-b from-slate-900 via-emerald-950 to-slate-900 border-emerald-500/30">
          {/* Background decorations */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-0 left-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-gradient-radial from-emerald-500/5 to-transparent" />
          </div>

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

          <div className="relative w-full h-full">
            {/* Menu Screen */}
            <AnimatePresence mode="wait">
              {gameState === "menu" && (
                <motion.div
                  key="menu"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 flex flex-col items-center justify-center z-20 p-6"
                >
                  <motion.div
                    animate={{ 
                      y: [0, -10, 0],
                      rotate: [0, 5, -5, 0],
                    }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <Puzzle className="w-24 h-24 text-emerald-400 mb-6 drop-shadow-[0_0_30px_rgba(52,211,153,0.5)]" />
                  </motion.div>
                  
                  <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 mb-3">
                    НАЙДИ ПАРЫ
                  </h2>
                  <p className="text-slate-400 mb-2 text-lg">{courseTitle}</p>
                  <p className="text-slate-500 text-sm mb-6 text-center max-w-md">
                    Переверни карточки и найди пары слово-перевод!
                    <br />
                    <span className="text-emerald-400">Чем меньше ходов, тем больше очков!</span>
                  </p>
                  
                  {/* Difficulty selector */}
                  <div className="flex gap-3 mb-8">
                    {(["easy", "medium", "hard"] as const).map((diff) => (
                      <Button
                        key={diff}
                        onClick={() => setDifficulty(diff)}
                        variant={difficulty === diff ? "default" : "outline"}
                        className={cn(
                          "min-w-24",
                          difficulty === diff 
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white"
                            : "border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20"
                        )}
                      >
                        {diff === "easy" && "Лёгкий"}
                        {diff === "medium" && "Средний"}
                        {diff === "hard" && "Сложный"}
                      </Button>
                    ))}
                  </div>
                  
                  <p className="text-slate-500 text-sm mb-6">
                    {settings.pairs} пар • {settings.pairs * 2} карточек
                  </p>
                  
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={startGame}
                      size="lg"
                      className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 hover:from-emerald-600 hover:via-teal-600 hover:to-cyan-600 text-white font-bold text-xl px-10 py-7 gap-3 shadow-2xl shadow-emerald-500/30 rounded-2xl"
                    >
                      <Sparkles className="w-6 h-6" />
                      НАЧАТЬ ИГРУ
                    </Button>
                  </motion.div>
                  
                  <Button
                    variant="ghost"
                    onClick={closeGame}
                    className="mt-6 text-slate-500 hover:text-white hover:bg-white/10"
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
                  className="absolute inset-0 flex flex-col p-4"
                >
                  {/* HUD */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-4">
                      {/* Timer */}
                      <div className="bg-slate-800/70 backdrop-blur-sm rounded-full px-4 py-2 flex items-center gap-2 border border-slate-700/50">
                        <Clock className="w-5 h-5 text-emerald-400" />
                        <span className="text-white font-mono text-lg">{formatTime(timer)}</span>
                      </div>
                      
                      {/* Moves */}
                      <div className="bg-slate-800/70 backdrop-blur-sm rounded-full px-4 py-2 flex items-center gap-2 border border-slate-700/50">
                        <RotateCcw className="w-5 h-5 text-teal-400" />
                        <span className="text-white font-bold">{moves}</span>
                      </div>
                      
                      {/* Combo */}
                      <AnimatePresence>
                        {combo > 1 && (
                          <motion.div
                            initial={{ scale: 0, x: -20 }}
                            animate={{ scale: 1, x: 0 }}
                            exit={{ scale: 0, x: -20 }}
                            className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/50 rounded-full px-4 py-2 backdrop-blur-sm"
                          >
                            <span className="text-yellow-400 font-bold flex items-center gap-1">
                              <Sparkles className="w-4 h-4" />
                              x{combo} COMBO!
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Progress */}
                      <div className="bg-emerald-500/20 border border-emerald-500/50 rounded-full px-4 py-2 backdrop-blur-sm">
                        <span className="text-emerald-300 font-bold">{matchedPairs}/{totalPairsRef.current}</span>
                      </div>
                      
                      {/* Score */}
                      <div className="bg-slate-800/70 backdrop-blur-sm rounded-full px-5 py-2 flex items-center gap-2 border border-slate-700/50">
                        <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                        <span className="text-white font-bold text-xl">{score}</span>
                      </div>
                    </div>
                  </div>

                  {/* Game Grid */}
                  <div className="flex-1 flex items-center justify-center min-h-0">
                    <div
                      className={cn(
                        "grid gap-2 sm:gap-3 md:gap-4 w-full mx-auto px-2 sm:px-4",
                        difficulty === "easy" && "grid-cols-4 max-w-[720px]",
                        difficulty === "medium" && "grid-cols-4 max-w-[720px]",
                        difficulty === "hard" && "grid-cols-4 max-w-[800px]"
                      )}
                    >
                      {cards.map((card) => (
                        <motion.button
                          key={card.id}
                          onClick={() => handleCardClick(card.id)}
                          className={cn(
                            "relative aspect-[4/5] w-full rounded-xl sm:rounded-2xl cursor-pointer transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400",
                            card.isMatched && "cursor-default"
                          )}
                          whileHover={!card.isFlipped && !card.isMatched ? { scale: 1.04 } : {}}
                          whileTap={!card.isFlipped && !card.isMatched ? { scale: 0.96 } : {}}
                          style={{ perspective: 1000 }}
                          aria-label={card.isFlipped || card.isMatched ? card.text : "Закрытая карточка"}
                        >
                          <motion.div
                            className="w-full h-full relative"
                            initial={false}
                            animate={{
                              rotateY: card.isFlipped || card.isMatched ? 180 : 0
                            }}
                            transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                            style={{ transformStyle: "preserve-3d" }}
                          >
                            {/* Card Back */}
                            <div
                              className={cn(
                                "absolute inset-0 rounded-xl sm:rounded-2xl flex items-center justify-center overflow-hidden",
                                "bg-gradient-to-br border-2 border-white/20 shadow-lg",
                                CARD_BACK_PATTERN,
                                "backface-hidden"
                              )}
                              style={{ backfaceVisibility: "hidden" }}
                            >
                              <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.08),transparent_30%)]" />
                              <div className="absolute inset-2 border border-white/10 rounded-lg sm:rounded-xl" />
                              <div className="absolute inset-4 border border-white/5 rounded-md sm:rounded-lg" />
                              <div className="text-3xl sm:text-4xl opacity-40 font-black">?</div>
                            </div>

                            {/* Card Front */}
                            <div
                              className={cn(
                                "absolute inset-0 rounded-xl sm:rounded-2xl flex flex-col items-center justify-center overflow-hidden p-2 sm:p-3",
                                "bg-gradient-to-br border-2 shadow-xl",
                                card.isMatched
                                  ? "border-yellow-400 shadow-yellow-500/40"
                                  : "border-white/30 shadow-black/20",
                                `bg-gradient-to-br ${CARD_COLORS[card.colorIndex]}`,
                                "backface-hidden"
                              )}
                              style={{
                                backfaceVisibility: "hidden",
                                transform: "rotateY(180deg)"
                              }}
                            >
                              {/* Matched glow overlay */}
                              {card.isMatched && (
                                <div className="absolute inset-0 bg-gradient-to-br from-yellow-400/20 via-transparent to-yellow-400/10 pointer-events-none" />
                              )}

                              {card.isMatched && (
                                <motion.div
                                  initial={{ scale: 0, rotate: -45 }}
                                  animate={{ scale: 1, rotate: 0 }}
                                  transition={{ type: "spring", stiffness: 300, damping: 12 }}
                                  className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10"
                                >
                                  <div className="bg-yellow-400 rounded-full p-0.5 sm:p-1 shadow-lg">
                                    <Star className="w-3 h-3 sm:w-4 sm:h-4 text-yellow-900 fill-yellow-900" />
                                  </div>
                                </motion.div>
                              )}

                              <CardText text={card.text} />
                            </div>
                          </motion.div>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Game Over Screen */}
              {gameState === "gameover" && (
                <motion.div
                  key="gameover"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 flex flex-col items-center justify-center z-20"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", delay: 0.2 }}
                  >
                    <Trophy className="w-24 h-24 text-yellow-400 mb-4 drop-shadow-[0_0_30px_rgba(250,204,21,0.5)]" />
                  </motion.div>
                  
                  <h2 className="text-4xl font-black text-white mb-2">ПОБЕДА!</h2>
                  <p className="text-slate-400 text-lg mb-8">Все пары найдены!</p>
                  
                  <div className="grid grid-cols-3 gap-6 mb-8">
                    <div className="text-center bg-slate-800/50 rounded-xl px-6 py-4 border border-slate-700/50">
                      <p className="text-slate-400 text-sm mb-1">Очки</p>
                      <p className="text-3xl font-bold text-yellow-400">{score}</p>
                    </div>
                    <div className="text-center bg-slate-800/50 rounded-xl px-6 py-4 border border-slate-700/50">
                      <p className="text-slate-400 text-sm mb-1">Время</p>
                      <p className="text-3xl font-bold text-emerald-400">{formatTime(timer)}</p>
                    </div>
                    <div className="text-center bg-slate-800/50 rounded-xl px-6 py-4 border border-slate-700/50">
                      <p className="text-slate-400 text-sm mb-1">Ходов</p>
                      <p className="text-3xl font-bold text-teal-400">{moves}</p>
                    </div>
                  </div>
                  
                  <div className="flex gap-4">
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                      <Button
                        onClick={startGame}
                        size="lg"
                        className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-bold px-8 py-6 gap-2 rounded-xl"
                      >
                        <RotateCcw className="w-5 h-5" />
                        Играть ещё
                      </Button>
                    </motion.div>
                    
                    <Button
                      onClick={closeGame}
                      size="lg"
                      className="bg-white text-slate-900 hover:bg-slate-100 border-0 font-semibold px-8 py-6 rounded-xl shadow-md"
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
