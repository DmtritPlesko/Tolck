import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring } from "framer-motion";
import { Rocket, Heart, Star, X, Zap, Target, Sparkles, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useBlasterGameSounds } from "@/hooks/useBlasterGameSounds";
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

interface Asteroid {
  id: string;
  wordId: string;
  text: string;
  lane: number; // Fixed lane position (0-4)
  delay: number; // Staggered delay
  duration: number;
  size: "small" | "medium" | "large";
  isCorrect: boolean;
  colorIndex: number;
}

interface BlasterGameProps {
  courseId: string;
  courseTitle: string;
  words: Word[];
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  speedMultiplier?: number;
  autoOpen?: boolean;
  correction?: GameCorrection | null;
}

const ASTEROID_COLORS = [
  "from-violet-500 via-purple-500 to-indigo-600",
  "from-orange-400 via-red-500 to-rose-600",
  "from-cyan-400 via-blue-500 to-indigo-600",
  "from-pink-400 via-rose-500 to-red-600",
  "from-emerald-400 via-green-500 to-teal-600",
  "from-amber-400 via-yellow-500 to-orange-600",
];

// Fixed lane positions to prevent overlap (percentages from left)
const LANE_POSITIONS = [10, 30, 50, 70, 90];

const shuffleArray = <T,>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

export const BlasterGame = ({ courseId, courseTitle, words, renderTrigger, onClose, speedMultiplier = 1, autoOpen, correction }: BlasterGameProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { checkAndAwardAchievements } = useAchievements();
  
  const { playShoot, playExplosion, startMusic, stopMusic, playLevelUp, playGameOver } = useBlasterGameSounds();
  const [isOpen, setIsOpen] = useState(false);
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameover">("menu");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [asteroids, setAsteroids] = useState<Asteroid[]>([]);
  const [explosions, setExplosions] = useState<{ id: string; x: number; y: number; success: boolean }[]>([]);
  const [showCorrect, setShowCorrect] = useState(false);
  const [showWrong, setShowWrong] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const [muzzleFlash, setMuzzleFlash] = useState(false);
  const [laserShot, setLaserShot] = useState<{ x: number; y: number; targetX: number; targetY: number } | null>(null);
  const escapedRef = useRef(false);
  const roundActiveRef = useRef(false);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const wordBagRef = useRef<Word[]>([]);
  const lastWordIdRef = useRef<string | null>(null);

  // Motion values for ultra-smooth crosshair (no re-renders)
  const crosshairX = useMotionValue(0);
  const crosshairY = useMotionValue(0);
  const smoothX = useSpring(crosshairX, { stiffness: 600, damping: 40, mass: 0.4 });
  const smoothY = useSpring(crosshairY, { stiffness: 600, damping: 40, mass: 0.4 });

  // Track mouse position for blaster aiming + crosshair
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (gameAreaRef.current) {
      const rect = gameAreaRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      crosshairX.set(px);
      crosshairY.set(py);
      const x = (px / rect.width) * 100;
      const y = (py / rect.height) * 100;
      setMousePos({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
    }
  }, [crosshairX, crosshairY]);

  const getRandomWord = useCallback(() => {
    if (words.length === 0) return null;
    // Refill bag when empty — ensures every word is shown before repeats.
    if (wordBagRef.current.length === 0) {
      let refill = shuffleArray(words);
      // Avoid immediate repeat of the last-seen word across bag boundary.
      if (words.length > 1 && lastWordIdRef.current && refill[0].id === lastWordIdRef.current) {
        const swapIdx = 1 + Math.floor(Math.random() * (refill.length - 1));
        [refill[0], refill[swapIdx]] = [refill[swapIdx], refill[0]];
      }
      wordBagRef.current = refill;
    }
    const next = wordBagRef.current.shift()!;
    lastWordIdRef.current = next.id;
    return next;
  }, [words]);

  const spawnAsteroids = useCallback((word: Word) => {
    const wrongWords = shuffleArray(words.filter(w => w.id !== word.id)).slice(0, Math.min(2 + Math.floor(level / 2), 4));
    
    // Speed: +25% base, +10% per level (compounding). Floor at 3.5s for playability.
    const clampedMultiplier = Math.max(0.5, Math.min(2, speedMultiplier));
    const speedFactor = 1.25 * Math.pow(1.1, level - 1) * clampedMultiplier;
    const baseDuration = Math.max((12 - level * 0.2) / speedFactor, 3.5);
    
    // Shuffle lanes to distribute asteroids evenly
    const availableLanes = shuffleArray([0, 1, 2, 3, 4]).slice(0, wrongWords.length + 1);
    
    const allAsteroids: Asteroid[] = [
      // Correct answer
      {
        id: `asteroid-${Date.now()}-correct`,
        wordId: word.id,
        text: word.translation,
        lane: availableLanes[0],
        delay: Math.random() * 0.8, // Slightly longer random delay
        duration: baseDuration + Math.random() * 2, // More variation
        size: "large",
        isCorrect: true,
        colorIndex: Math.floor(Math.random() * ASTEROID_COLORS.length),
      },
      // Wrong answers with staggered delays
      ...wrongWords.map((w, i) => ({
        id: `asteroid-${Date.now()}-${i}`,
        wordId: w.id,
        text: w.translation,
        lane: availableLanes[i + 1],
        delay: 0.5 + i * 0.6 + Math.random() * 0.4, // More staggered delays
        duration: baseDuration + 1 + Math.random() * 2, // Wrong answers slightly slower
        size: (["small", "medium", "large"] as const)[Math.floor(Math.random() * 3)],
        isCorrect: false,
        colorIndex: Math.floor(Math.random() * ASTEROID_COLORS.length),
      })),
    ];

    setAsteroids(allAsteroids);
  }, [words, level, speedMultiplier]);

  const nextRound = useCallback(() => {
    const newWord = getRandomWord();
    if (newWord) {
      setCurrentWord(newWord);
      escapedRef.current = false;
      roundActiveRef.current = true;
      setTimeout(() => {
        spawnAsteroids(newWord);
      }, 600);
    }
  }, [getRandomWord, spawnAsteroids]);

  const startGame = useCallback(() => {
    setGameState("playing");
    setScore(0);
    setLives(3);
    setLevel(1);
    setCombo(0);
    setMaxCombo(0);
    setAsteroids([]);
    setExplosions([]);
    escapedRef.current = false;
    roundActiveRef.current = false;
    wordBagRef.current = [];
    lastWordIdRef.current = null;
    
    // Start background music
    startMusic();
    
    setTimeout(() => {
      nextRound();
    }, 300);
  }, [nextRound, startMusic]);

  const endGame = useCallback(async () => {
    setGameState("gameover");
    roundActiveRef.current = false;
    setAsteroids([]);
    stopMusic();
    playGameOver();
    
    // Record activity and update streak
    if (user) {
      const xpEarned = xpReward("blaster", { score, level });
      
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
        exerciseType: "blaster",
        wordsCount: level,
        xpEarned: xpEarned,
      });

      await checkAndAwardAchievements(user.id);
    }
  }, [stopMusic, playGameOver, user, checkAndAwardAchievements, score, level]);

  const handleAsteroidClick = useCallback((asteroid: Asteroid, e: React.MouseEvent) => {
    if (!roundActiveRef.current) return;

    // Play shoot sound
    playShoot();

    // Get click position for laser effect
    if (gameAreaRef.current) {
      const rect = gameAreaRef.current.getBoundingClientRect();
      const targetX = ((e.clientX - rect.left) / rect.width) * 100;
      const targetY = ((e.clientY - rect.top) / rect.height) * 100;
      
      // Show laser beam + muzzle flash
      setLaserShot({ x: 50, y: 100, targetX, targetY });
      setMuzzleFlash(true);
      setTimeout(() => setLaserShot(null), 220);
      setTimeout(() => setMuzzleFlash(false), 160);
    }

    // Play explosion sound
    playExplosion(asteroid.isCorrect);

    // Create explosion effect
    setExplosions(prev => [...prev, { 
      id: asteroid.id, 
      x: LANE_POSITIONS[asteroid.lane], 
      y: 50,
      success: asteroid.isCorrect 
    }]);
    
    setTimeout(() => {
      setExplosions(prev => prev.filter(e => e.id !== asteroid.id));
    }, 600);

    // Remove clicked asteroid
    setAsteroids(prev => prev.filter(a => a.id !== asteroid.id));

    if (asteroid.isCorrect) {
      // Correct answer!
      roundActiveRef.current = false;
      const comboBonus = combo * 5;
      const points = 10 + comboBonus + (level * 2);
      setScore(prev => prev + points);
      setCombo(prev => {
        const newCombo = prev + 1;
        setMaxCombo(m => Math.max(m, newCombo));
        return newCombo;
      });
      setShowCorrect(true);
      setTimeout(() => setShowCorrect(false), 400);

      // Level up every 50 points
      if ((score + points) >= level * 50) {
        setLevel(prev => prev + 1);
        playLevelUp();
        toast({
          title: `🚀 Уровень ${level + 1}!`,
          description: "Скорость +10%!",
        });
      }

      // Next word after delay
      setTimeout(() => {
        setAsteroids([]);
        nextRound();
      }, 800);
    } else {
      // Wrong answer
      setCombo(0);
      setScreenShake(true);
      setTimeout(() => setScreenShake(false), 300);
      setShowWrong(true);
      setTimeout(() => setShowWrong(false), 400);
      
      setLives(prev => {
        const newLives = prev - 1;
        if (newLives <= 0) {
          setTimeout(() => endGame(), 500);
        }
        return newLives;
      });
    }
  }, [combo, level, score, nextRound, endGame, toast, playShoot, playExplosion, playLevelUp]);

  // Handle asteroid escape (animation end)
  const handleAsteroidEscape = useCallback((asteroid: Asteroid) => {
    if (!roundActiveRef.current || escapedRef.current) return;
    
    if (asteroid.isCorrect) {
      escapedRef.current = true;
      roundActiveRef.current = false;
      setCombo(0);
      setScreenShake(true);
      setTimeout(() => setScreenShake(false), 300);
      
      setLives(prev => {
        const newLives = prev - 1;
        if (newLives <= 0) {
          setTimeout(() => endGame(), 500);
          return newLives;
        }
        
        // Start next round
        setTimeout(() => {
          setAsteroids([]);
          nextRound();
        }, 800);
        
        return newLives;
      });
    }
  }, [nextRound, endGame]);

  const closeGame = useCallback(() => {
    setIsOpen(false);
    setGameState("menu");
    setAsteroids([]);
    roundActiveRef.current = false;
    stopMusic();
    onClose?.();
  }, [stopMusic, onClose]);

  const asteroidSizes = {
    small: { width: 90, height: 90, textSize: "text-sm" },
    medium: { width: 110, height: 110, textSize: "text-base" },
    large: { width: 130, height: 130, textSize: "text-lg" },
  };

  // Calculate blaster rotation angle based on mouse position
  const blasterAngle = Math.atan2(mousePos.y - 95, mousePos.x - 50) * (180 / Math.PI) + 90;

  // Generate stars only once
  const stars = useRef(
    [...Array(60)].map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: Math.random() * 2 + 1,
      duration: 2 + Math.random() * 3,
      delay: Math.random() * 2,
    }))
  ).current;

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
          className="bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white gap-1 shadow-lg shadow-purple-500/25"
        >
          <Rocket className="w-4 h-4" />
          Бластер
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={(o) => { if (!o) closeGame(); else setIsOpen(true); }}>
        <DialogContent className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-screen !rounded-none p-0 overflow-hidden bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 border-indigo-500/30">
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
          {/* Stars background */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {stars.map((star) => (
              <motion.div
                key={star.id}
                className="absolute rounded-full bg-white"
                style={{
                  left: `${star.left}%`,
                  top: `${star.top}%`,
                  width: star.size,
                  height: star.size,
                }}
                animate={{
                  opacity: [0.2, 0.8, 0.2],
                  scale: [1, 1.3, 1],
                }}
                transition={{
                  duration: star.duration,
                  repeat: Infinity,
                  delay: star.delay,
                  ease: "easeInOut",
                }}
              />
            ))}
            
            {/* Nebula effects */}
            <div className="absolute top-0 left-0 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-0 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-gradient-radial from-indigo-500/5 to-transparent" />
          </div>

          <motion.div 
            className="relative w-full h-full"
            animate={screenShake ? { x: [0, -5, 5, -5, 5, 0] } : {}}
            transition={{ duration: 0.3 }}
          >
            {/* Menu Screen */}
            <AnimatePresence mode="wait">
              {gameState === "menu" && (
                <motion.div
                  key="menu"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="absolute inset-0 flex flex-col items-center justify-center z-20"
                >
                  <motion.div
                    animate={{ 
                      y: [0, -15, 0],
                      rotate: [0, 5, -5, 0],
                    }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    className="relative"
                  >
                    <Rocket className="w-28 h-28 text-purple-400 mb-6 drop-shadow-[0_0_30px_rgba(168,85,247,0.5)]" />
                    <motion.div
                      animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                      className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-16 h-4 bg-gradient-to-t from-orange-500 via-yellow-400 to-transparent rounded-full blur-sm"
                    />
                  </motion.div>
                  
                  <h2 className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-400 mb-3">
                    БЛАСТЕР
                  </h2>
                  <p className="text-slate-400 mb-2 text-lg">{courseTitle}</p>
                  <p className="text-slate-500 text-sm mb-8 text-center max-w-md px-4 leading-relaxed">
                    Целься и стреляй по астероидам с правильным переводом!
                    <br />
                    <span className="text-purple-400">Не дай правильному ответу улететь!</span>
                  </p>
                  
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Button
                      onClick={startGame}
                      size="lg"
                      className="bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 hover:from-purple-600 hover:via-pink-600 hover:to-indigo-600 text-white font-bold text-xl px-10 py-7 gap-3 shadow-2xl shadow-purple-500/30 rounded-2xl"
                    >
                      <Zap className="w-6 h-6" />
                      НАЧАТЬ ИГРУ
                    </Button>
                  </motion.div>
                  
                  <Button
                    onClick={closeGame}
                    className="mt-6 bg-white text-slate-900 hover:bg-slate-100 border-0 font-semibold shadow-md"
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
                  className="absolute inset-0"
                  onMouseMove={handleMouseMove}
                >
                  {/* HUD */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-30">
                    <div className="flex items-center gap-4">
                      {/* Lives */}
                      <div className="flex items-center gap-1.5 bg-slate-800/50 backdrop-blur-sm rounded-full px-3 py-2 border border-slate-700/50">
                        {[...Array(3)].map((_, i) => (
                          <motion.div
                            key={i}
                            animate={i >= lives ? { scale: [1, 0.8], opacity: 0.3 } : {}}
                          >
                            <Heart
                              className={cn(
                                "w-6 h-6 transition-all drop-shadow-lg",
                                i < lives 
                                  ? "text-red-500 fill-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]" 
                                  : "text-slate-700 fill-slate-700"
                              )}
                            />
                          </motion.div>
                        ))}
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
                      {/* Level */}
                      <div className="bg-purple-500/20 border border-purple-500/50 rounded-full px-4 py-2 backdrop-blur-sm">
                        <span className="text-purple-300 font-bold">Ур. {level}</span>
                      </div>
                      {/* Score */}
                      <div className="bg-slate-800/70 backdrop-blur-sm rounded-full px-5 py-2 flex items-center gap-2 border border-slate-700/50">
                        <Star className="w-5 h-5 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]" />
                        <span className="text-white font-bold text-xl">{score}</span>
                      </div>
                    </div>
                  </div>

                  {/* Current Word */}
                  <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={currentWord?.id}
                        initial={{ scale: 0.8, y: -30, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.8, y: 30, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 300, damping: 25 }}
                        className={cn(
                          "bg-gradient-to-br from-slate-800/90 to-slate-900/90 backdrop-blur-md border-2 rounded-2xl px-10 py-5 shadow-2xl",
                          showCorrect && "border-green-400 shadow-green-500/30",
                          showWrong && "border-red-400 shadow-red-500/30",
                          !showCorrect && !showWrong && "border-purple-500/50 shadow-purple-500/20"
                        )}
                      >
                        <p className="text-slate-400 text-sm mb-1 text-center">Найди перевод:</p>
                        <div className="flex items-center justify-center gap-3">
                          <h3 className="text-3xl font-black text-white text-center tracking-wide">
                            {currentWord?.word}
                          </h3>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Game Area */}
                  <div 
                    ref={gameAreaRef}
                    className="absolute inset-0 top-36 bottom-24 overflow-hidden cursor-none"
                  >
                    {/* Lane guides (subtle) */}
                    {LANE_POSITIONS.map((pos, i) => (
                      <div
                        key={i}
                        className="absolute top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-purple-500/10 to-transparent"
                        style={{ left: `${pos}%` }}
                      />
                    ))}

                    {/* Asteroids */}
                    <AnimatePresence>
                      {asteroids.map((asteroid) => {
                        const size = asteroidSizes[asteroid.size];
                        const xPos = LANE_POSITIONS[asteroid.lane];
                        
                        return (
                          <motion.button
                            key={asteroid.id}
                            initial={{ 
                              y: -size.height,
                              opacity: 0,
                              scale: 0.5,
                            }}
                            animate={{ 
                              y: "calc(100vh - 180px)",
                              opacity: 1,
                              scale: 1,
                            }}
                            exit={{ 
                              scale: 0, 
                              opacity: 0,
                            }}
                            transition={{
                              y: { 
                                duration: asteroid.duration, 
                                ease: "linear",
                                delay: asteroid.delay,
                              },
                              opacity: { duration: 0.3, delay: asteroid.delay },
                              scale: { duration: 0.3, delay: asteroid.delay },
                            }}
                            onAnimationComplete={(definition) => {
                              if (typeof definition === 'object' && 'y' in definition) {
                                handleAsteroidEscape(asteroid);
                              }
                            }}
                            onClick={(e) => handleAsteroidClick(asteroid, e)}
                            className="absolute group cursor-none"
                            style={{
                              left: `${xPos}%`,
                              width: size.width,
                              height: size.height,
                              marginLeft: -size.width / 2,
                              willChange: "transform",
                            }}
                          >
                            {/* Asteroid glow (pulsing) */}
                            <motion.div
                              animate={{ opacity: [0.4, 0.7, 0.4], scale: [1, 1.08, 1] }}
                              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                              className={cn(
                                "absolute inset-0 rounded-full blur-2xl group-hover:opacity-90 transition-opacity",
                                `bg-gradient-to-br ${ASTEROID_COLORS[asteroid.colorIndex]}`
                              )}
                            />
                            
                            {/* Asteroid body (slow rotation) */}
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 30 + (asteroid.colorIndex % 4) * 6, repeat: Infinity, ease: "linear" }}
                              className={cn(
                                "relative w-full h-full rounded-full flex items-center justify-center",
                                "bg-gradient-to-br shadow-2xl",
                                "border-2 border-white/30",
                                "group-hover:scale-110 group-hover:border-yellow-400 transition-all duration-150",
                                ASTEROID_COLORS[asteroid.colorIndex]
                              )}
                            >
                              {/* Inner shine */}
                              <div className="absolute top-2 left-3 w-1/3 h-1/4 bg-white/30 rounded-full blur-sm" />
                              {/* Craters */}
                              <div className="absolute bottom-3 right-4 w-4 h-4 bg-black/20 rounded-full" />
                              <div className="absolute top-1/2 right-2 w-2 h-2 bg-black/15 rounded-full" />
                              
                              {/* Counter-rotate the text so it stays readable */}
                              <motion.span
                                animate={{ rotate: -360 }}
                                transition={{ duration: 30 + (asteroid.colorIndex % 4) * 6, repeat: Infinity, ease: "linear" }}
                                className={cn(
                                  "text-white font-bold text-center px-3 drop-shadow-lg leading-tight",
                                  size.textSize
                                )}
                              >
                                {asteroid.text}
                              </motion.span>
                            </motion.div>
                            
                            {/* Target reticle on hover */}
                            <motion.div
                              className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity"
                              initial={false}
                            >
                              <svg viewBox="0 0 100 100" className="w-full h-full">
                                <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(250,204,21,0.5)" strokeWidth="2" strokeDasharray="10 5" />
                                <line x1="50" y1="5" x2="50" y2="25" stroke="rgba(250,204,21,0.7)" strokeWidth="2" />
                                <line x1="50" y1="75" x2="50" y2="95" stroke="rgba(250,204,21,0.7)" strokeWidth="2" />
                                <line x1="5" y1="50" x2="25" y2="50" stroke="rgba(250,204,21,0.7)" strokeWidth="2" />
                                <line x1="75" y1="50" x2="95" y2="50" stroke="rgba(250,204,21,0.7)" strokeWidth="2" />
                              </svg>
                            </motion.div>
                          </motion.button>
                        );
                      })}
                    </AnimatePresence>

                    {/* Laser beam effect */}
                    <AnimatePresence>
                      {laserShot && (
                        <motion.div
                          initial={{ opacity: 1 }}
                          animate={{ opacity: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.15 }}
                          className="absolute inset-0 pointer-events-none z-50"
                        >
                          <svg className="w-full h-full">
                            <defs>
                              <linearGradient id="laserGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                                <stop offset="0%" stopColor="#00ff00" stopOpacity="0" />
                                <stop offset="50%" stopColor="#00ff00" stopOpacity="1" />
                                <stop offset="100%" stopColor="#00ff00" stopOpacity="0" />
                              </linearGradient>
                              <filter id="laserGlow">
                                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                                <feMerge>
                                  <feMergeNode in="coloredBlur"/>
                                  <feMergeNode in="SourceGraphic"/>
                                </feMerge>
                              </filter>
                            </defs>
                            <line
                              x1={`${laserShot.x}%`}
                              y1={`${laserShot.y}%`}
                              x2={`${laserShot.targetX}%`}
                              y2={`${laserShot.targetY}%`}
                              stroke="#00ff00"
                              strokeWidth="4"
                              filter="url(#laserGlow)"
                            />
                            <line
                              x1={`${laserShot.x}%`}
                              y1={`${laserShot.y}%`}
                              x2={`${laserShot.targetX}%`}
                              y2={`${laserShot.targetY}%`}
                              stroke="#88ff88"
                              strokeWidth="2"
                            />
                          </svg>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Explosions */}
                    <AnimatePresence>
                      {explosions.map((explosion) => (
                        <motion.div
                          key={explosion.id}
                          initial={{ scale: 0, opacity: 1 }}
                          animate={{ scale: 4, opacity: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.6, ease: "easeOut" }}
                          className="absolute pointer-events-none"
                          style={{
                            left: `${explosion.x}%`,
                            top: `${explosion.y}%`,
                            transform: "translate(-50%, -50%)",
                          }}
                        >
                          {/* Shockwave ring */}
                          <motion.div
                            initial={{ scale: 0, opacity: 0.7 }}
                            animate={{ scale: 6, opacity: 0 }}
                            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                            className={cn(
                              "absolute w-24 h-24 rounded-full border-4",
                              explosion.success ? "border-emerald-300" : "border-orange-400"
                            )}
                            style={{ left: "50%", top: "50%", marginLeft: -48, marginTop: -48 }}
                          />
                          <div className={cn(
                            "w-24 h-24 rounded-full blur-xl",
                            explosion.success 
                              ? "bg-gradient-to-r from-green-400 via-emerald-400 to-teal-400"
                              : "bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500"
                          )} />
                          
                          {/* Particles */}
                          {[...Array(16)].map((_, i) => (
                            <motion.div
                              key={i}
                              initial={{ scale: 1, x: 0, y: 0, opacity: 1 }}
                              animate={{ 
                                scale: 0,
                                x: Math.cos(i * 22.5 * Math.PI / 180) * (110 + Math.random() * 40),
                                y: Math.sin(i * 22.5 * Math.PI / 180) * (110 + Math.random() * 40),
                                opacity: 0,
                              }}
                              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                              className={cn(
                                "absolute w-2.5 h-2.5 rounded-full",
                                explosion.success ? "bg-green-400" : "bg-orange-400"
                              )}
                              style={{
                                left: "50%",
                                top: "50%",
                                marginLeft: -5,
                                marginTop: -5,
                              }}
                            />
                          ))}
                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {/* Crosshair — tracks cursor exactly via spring-smoothed motion values */}
                    <motion.div
                      className="absolute top-0 left-0 pointer-events-none z-[55]"
                      style={{
                        x: smoothX,
                        y: smoothY,
                        translateX: "-50%",
                        translateY: "-50%",
                      }}
                    >
                      <svg width="44" height="44" viewBox="0 0 44 44">
                        <circle cx="22" cy="22" r="17" fill="none" stroke="rgba(74, 222, 128, 0.55)" strokeWidth="2" />
                        <circle cx="22" cy="22" r="9" fill="none" stroke="rgba(74, 222, 128, 0.35)" strokeWidth="1" strokeDasharray="3 3" />
                        <circle cx="22" cy="22" r="2.5" fill="rgba(74, 222, 128, 0.95)" />
                        <line x1="22" y1="2" x2="22" y2="11" stroke="rgba(74, 222, 128, 0.85)" strokeWidth="2" />
                        <line x1="22" y1="33" x2="22" y2="42" stroke="rgba(74, 222, 128, 0.85)" strokeWidth="2" />
                        <line x1="2" y1="22" x2="11" y2="22" stroke="rgba(74, 222, 128, 0.85)" strokeWidth="2" />
                        <line x1="33" y1="22" x2="42" y2="22" stroke="rgba(74, 222, 128, 0.85)" strokeWidth="2" />
                      </svg>
                    </motion.div>
                  </div>

                  {/* Blaster - Visual weapon at the bottom */}
                  <div className="absolute bottom-0 left-0 right-0 h-24 z-40 pointer-events-none">
                    {/* Platform */}
                    <div className="absolute bottom-0 left-0 right-0 h-8 bg-gradient-to-t from-slate-800 to-transparent" />
                    
                    {/* Blaster weapon */}
                    <motion.div
                      className="absolute bottom-2 left-1/2 -translate-x-1/2"
                      style={{
                        rotate: Math.max(-45, Math.min(45, blasterAngle)),
                        transformOrigin: "center bottom",
                      }}
                    >
                      {/* Barrel */}
                      <div className="relative">
                        {/* Main cannon */}
                        <div className="w-8 h-32 bg-gradient-to-t from-slate-600 via-slate-500 to-slate-400 rounded-t-lg mx-auto relative">
                          {/* Barrel inner */}
                          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-4 h-4 bg-slate-800 rounded-full" />
                          {/* Energy glow */}
                          <motion.div
                            animate={{ opacity: [0.3, 0.8, 0.3] }}
                            transition={{ duration: 1, repeat: Infinity }}
                            className="absolute top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-green-400 rounded-full blur-sm"
                          />
                          {/* Muzzle flash on shot */}
                          <AnimatePresence>
                            {muzzleFlash && (
                              <motion.div
                                initial={{ scale: 0.4, opacity: 1 }}
                                animate={{ scale: 2.2, opacity: 0 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.16, ease: "easeOut" }}
                                className="absolute -top-3 left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-green-300 blur-md"
                              />
                            )}
                          </AnimatePresence>
                          {/* Side details */}
                          <div className="absolute top-8 left-0 w-2 h-12 bg-gradient-to-r from-slate-700 to-slate-600 rounded-r" />
                          <div className="absolute top-8 right-0 w-2 h-12 bg-gradient-to-l from-slate-700 to-slate-600 rounded-l" />
                          {/* Stripes */}
                          <div className="absolute top-20 left-1 right-1 h-1 bg-yellow-500/60 rounded" />
                          <div className="absolute top-24 left-1 right-1 h-1 bg-yellow-500/60 rounded" />
                        </div>
                        
                        {/* Base/Mount */}
                        <div className="w-16 h-6 bg-gradient-to-b from-slate-500 to-slate-700 rounded-b-lg mx-auto -mt-1">
                          {/* Rivets */}
                          <div className="absolute bottom-1 left-2 w-2 h-2 bg-slate-800 rounded-full" />
                          <div className="absolute bottom-1 right-2 w-2 h-2 bg-slate-800 rounded-full" />
                        </div>
                        
                        {/* Energy coils */}
                        <motion.div
                          animate={{ 
                            boxShadow: [
                              "0 0 10px 2px rgba(74, 222, 128, 0.3)",
                              "0 0 20px 4px rgba(74, 222, 128, 0.6)",
                              "0 0 10px 2px rgba(74, 222, 128, 0.3)",
                            ]
                          }}
                          transition={{ duration: 0.5, repeat: Infinity }}
                          className="absolute top-16 left-1/2 -translate-x-1/2 w-10 h-3 bg-green-500/30 rounded-full"
                        />
                      </div>
                    </motion.div>

                    {/* (crosshair moved into the game area for pixel-accurate tracking) */}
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
                  className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-slate-900/90 backdrop-blur-md"
                >
                  <motion.div
                    initial={{ y: -50, rotate: -10 }}
                    animate={{ y: 0, rotate: 0 }}
                    transition={{ type: "spring", bounce: 0.5 }}
                  >
                    <Target className="w-24 h-24 text-purple-400 mb-4 mx-auto drop-shadow-[0_0_30px_rgba(168,85,247,0.5)]" />
                  </motion.div>
                  
                  <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400 mb-2">
                    ИГРА ОКОНЧЕНА
                  </h2>
                  
                  <motion.div 
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 backdrop-blur-md border border-slate-700/50 rounded-3xl p-8 mt-4 mb-6"
                  >
                    <motion.div 
                      className="flex items-center justify-center gap-3 mb-4"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.3, type: "spring" }}
                    >
                      <Star className="w-10 h-10 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />
                      <span className="text-5xl font-black text-white">{score}</span>
                    </motion.div>
                    <p className="text-slate-400 text-center mb-4">Очков набрано</p>
                    
                    <div className="flex justify-center gap-8">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-purple-400">{level}</p>
                        <p className="text-sm text-slate-500">Уровень</p>
                      </div>
                      <div className="text-center">
                        <p className="text-3xl font-bold text-yellow-400">{maxCombo}</p>
                        <p className="text-sm text-slate-500">Макс. комбо</p>
                      </div>
                    </div>
                  </motion.div>

                  <motion.div 
                    className="flex gap-4"
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.4 }}
                  >
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                      <Button
                        onClick={startGame}
                        size="lg"
                        className="bg-gradient-to-r from-purple-500 via-pink-500 to-indigo-500 hover:from-purple-600 hover:via-pink-600 hover:to-indigo-600 text-white font-bold gap-2 shadow-xl shadow-purple-500/25 rounded-xl px-8"
                      >
                        <Zap className="w-5 h-5" />
                        Ещё раз
                      </Button>
                    </motion.div>
                    <Button
                      onClick={closeGame}
                      size="lg"
                      className="bg-white text-slate-900 hover:bg-slate-100 border-0 font-semibold rounded-xl shadow-md"
                    >
                      Закрыть
                    </Button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </DialogContent>
      </Dialog>

      <style>{`
        .cursor-crosshair { cursor: crosshair; }
      `}</style>
    </>
  );
};
