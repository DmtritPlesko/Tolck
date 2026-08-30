import { useState, useCallback, useEffect, useRef, memo } from "react";
import { motion, AnimatePresence, useSpring, useTransform, useVelocity } from "framer-motion";
import { Heart, Star, Trophy, Play, RotateCcw, Volume2, VolumeX, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { GameCorrectionButton, type GameCorrection } from "@/components/learning/GameCorrectionButton";
import { useAuth } from "@/hooks/useAuth";
import { useAchievements } from "@/hooks/useAchievements";

import { useGameSounds } from "@/hooks/useGameSounds";
import { usePlaneGameSounds } from "@/hooks/usePlaneGameSounds";
import { supabase } from "@/integrations/supabase/client";
import { streakService } from "@/services/streakService";
import { xpReward, calculateLevel } from "@/lib/xpSystem";
import catPilot from "@/assets/games/cat-pilot.png";
import sunsetSkyBg from "@/assets/games/sunset-sky-bg.jpg";

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription?: string | null;
}

interface PlaneGameProps {
  courseId: string;
  courseTitle: string;
  words: Word[];
  renderTrigger?: (onClick: () => void) => React.ReactNode;
  onClose?: () => void;
  speedMultiplier?: number;
  autoOpen?: boolean;
  correction?: GameCorrection | null;
}

interface Obstacle {
  id: string;
  text: string;
  isCorrect: boolean;
  lane: number;
  x: number;
  color: string;
  wordGroupId: number; // which word group this belongs to
}

const CLOUD_COLORS = [
  "from-white via-gray-100 to-gray-200",
  "from-rose-100 via-pink-50 to-white",
  "from-orange-100 via-amber-50 to-white",
  "from-purple-100 via-violet-50 to-white",
  "from-sky-100 via-blue-50 to-white",
];

const LANE_POSITIONS = [10, 27.5, 45, 62.5, 80];

const shuffleArray = <T,>(array: T[]): T[] => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

// Memoized engine exhaust — particles never re-mount on parent re-renders
const EngineExhaust = memo(() => (
  <>
    <div className="absolute -left-4 top-1/2 -translate-y-1/2 flex gap-1 pointer-events-none">
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          className="rounded-full bg-gradient-to-r from-orange-400 to-yellow-300"
          style={{ width: 8 - i, height: 8 - i }}
          animate={{ opacity: [0.9, 0.3], x: [-6 * i, -20 * i] }}
          transition={{ duration: 0.4, delay: i * 0.05, repeat: Infinity, repeatType: "mirror" }}
        />
      ))}
    </div>
    <div className="absolute inset-0 pointer-events-none">
      {[...Array(3)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-2 h-2 rounded-full bg-white/80"
          style={{ top: `${30 + i * 20}%`, left: `-${20 + i * 10}px` }}
          animate={{ opacity: [0, 0.8, 0], x: [-20, -60, -100] }}
          transition={{ duration: 1, delay: i * 0.2, repeat: Infinity }}
        />
      ))}
    </div>
  </>
));
EngineExhaust.displayName = "EngineExhaust";


export const PlaneGame = ({ courseId, courseTitle, words, renderTrigger, onClose, speedMultiplier = 1, autoOpen, correction }: PlaneGameProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const { checkAndAwardAchievements } = useAchievements();
  
  const { playShoot, playExplosion, playLevelUp, playGameOver } = useGameSounds();
  const { startAmbient, stopAmbient, playCloudHit } = usePlaneGameSounds();
  
  const [isOpen, setIsOpen] = useState(false);
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameover" | "victory">("menu");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [currentWord, setCurrentWord] = useState<Word | null>(null);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [playerLane, setPlayerLane] = useState(2);
  const [showCorrect, setShowCorrect] = useState(false);
  const [showWrong, setShowWrong] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [collectedStars, setCollectedStars] = useState<string[]>([]);
  const [hitObstacles, setHitObstacles] = useState<string[]>([]);
  const collectedStarsRef = useRef<Set<string>>(new Set());
  const hitObstaclesRef = useRef<Set<string>>(new Set());
  const [wordsCompleted, setWordsCompleted] = useState(0);
  
  const gameLoopRef = useRef<number | null>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const cloudRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const scoreRef = useRef(score);
  const levelRef = useRef(level);
  const livesRef = useRef(lives);
  const playerLaneRef = useRef(playerLane);
  const comboRef = useRef(combo);
  const wordsCompletedRef = useRef(wordsCompleted);
  const gameStateRef = useRef(gameState);

  // Smooth spring for cat vertical position — avoids spring re-trigger jitter
  const catYSpring = useSpring(LANE_POSITIONS[2], {
    stiffness: 260,
    damping: 30,
    mass: 1.1,
  });
  const catTop = useTransform(catYSpring, (v) => `${v}%`);
  const catVelocity = useVelocity(catYSpring);
  // velocity is in %/sec; positive = moving down (nose up), negative = moving up (nose down)
  const catRotate = useTransform(catVelocity, [-80, 0, 80], [-22, -15, -8]);

  useEffect(() => {
    catYSpring.set(LANE_POSITIONS[playerLane]);
  }, [playerLane, catYSpring]);

  // Word queue management
  const wordQueueRef = useRef<Word[]>([]);
  const wordIndexRef = useRef(0);
  const groupIdRef = useRef(0);
  const activeGroupRef = useRef<number | null>(null);
  const spawnedGroupsRef = useRef<Set<number>>(new Set());
  const obstaclesRef = useRef<Obstacle[]>([]);

  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { levelRef.current = level; }, [level]);
  useEffect(() => { livesRef.current = lives; }, [lives]);
  useEffect(() => { playerLaneRef.current = playerLane; }, [playerLane]);
  useEffect(() => { comboRef.current = combo; }, [combo]);
  useEffect(() => { wordsCompletedRef.current = wordsCompleted; }, [wordsCompleted]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);


  const spawnCloudGroup = useCallback((word: Word, baseX: number) => {
    const wrongWords = shuffleArray(words.filter(w => w.id !== word.id)).slice(0, Math.min(2 + Math.floor(levelRef.current / 2), 3));
    const availableLanes = shuffleArray([0, 1, 2, 3, 4]).slice(0, wrongWords.length + 1);
    const shuffledColors = shuffleArray([...CLOUD_COLORS]);
    const gId = groupIdRef.current++;

    const newObstacles: Obstacle[] = [
      {
        id: `obs-${Date.now()}-${gId}-correct`,
        text: word.translation,
        isCorrect: true,
        lane: availableLanes[0],
        x: baseX + Math.random() * 5,
        color: shuffledColors[0],
        wordGroupId: gId,
      },
      ...wrongWords.map((w, i) => ({
        id: `obs-${Date.now()}-${gId}-${i}`,
        text: w.translation,
        isCorrect: false,
        lane: availableLanes[i + 1],
        x: baseX + 18 + i * 18 + Math.random() * 5,
        color: shuffledColors[(i + 1) % shuffledColors.length],
        wordGroupId: gId,
      })),
    ];

    activeGroupRef.current = gId;
    spawnedGroupsRef.current.add(gId);
    setCurrentWord(word);
    
    setObstacles(prev => {
      const updated = [...prev, ...newObstacles];
      obstaclesRef.current = updated;
      return updated;
    });
    
    return gId;
  }, [words]);


  const endGame = useCallback(async () => {
    setGameState("gameover");
    stopAmbient();
    playGameOver();

    if (user) {
      const xpEarned = xpReward("plane", { score: scoreRef.current, level: levelRef.current });
      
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
        exerciseType: "plane",
        wordsCount: levelRef.current,
        xpEarned: xpEarned,
      });

      await checkAndAwardAchievements(user.id);
    }
  }, [user, stopAmbient, playGameOver, checkAndAwardAchievements]);

  const startGame = () => {
    // Build shuffled word queue with ALL words
    const shuffled = shuffleArray([...words]);
    wordQueueRef.current = shuffled;
    wordIndexRef.current = 0;
    groupIdRef.current = 0;
    activeGroupRef.current = null;
    spawnedGroupsRef.current.clear();
    
    setGameState("playing");
    setScore(0);
    setLives(3);
    livesRef.current = 3;
    setLevel(1);
    setCombo(0);
    comboRef.current = 0;
    setMaxCombo(0);
    setPlayerLane(2);
    playerLaneRef.current = 2;
    setObstacles([]);
    obstaclesRef.current = [];
    setCollectedStars([]);
    setHitObstacles([]);
    collectedStarsRef.current.clear();
    hitObstaclesRef.current.clear();
    setWordsCompleted(0);
    wordsCompletedRef.current = 0;
    gameStateRef.current = "playing";
    if (!isMuted) startAmbient();

    // Spawn first word
    setTimeout(() => {
      const firstWord = shuffled[0];
      wordIndexRef.current = 1;
      spawnCloudGroup(firstWord, 100);
    }, 500);
  };

  // All collision handling via refs — no stale closures
  const handleCollisionRef = useRef<(obs: Obstacle) => void>(() => {});
  
  handleCollisionRef.current = (obstacle: Obstacle) => {
    if (collectedStarsRef.current.has(obstacle.id) || hitObstaclesRef.current.has(obstacle.id)) return;

    if (obstacle.isCorrect) {
      collectedStarsRef.current.add(obstacle.id);
      setCollectedStars(prev => [...prev, obstacle.id]);
      playCloudHit(true);
      setShowCorrect(true);
      setTimeout(() => setShowCorrect(false), 300);
      
      const newCombo = comboRef.current + 1;
      comboRef.current = newCombo;
      setCombo(newCombo);
      setMaxCombo(max => Math.max(max, newCombo));
      const comboBonus = Math.floor(newCombo / 3) * 5;
      const newScore = scoreRef.current + 10 + comboBonus;
      scoreRef.current = newScore;
      setScore(newScore);

      const newCompleted = wordsCompletedRef.current + 1;
      wordsCompletedRef.current = newCompleted;
      setWordsCompleted(newCompleted);
      // Every 5 correct words — level up (speed increases)
      if (newCompleted % 5 === 0) {
        const newLevel = levelRef.current + 1;
        levelRef.current = newLevel;
        setLevel(newLevel);
        playLevelUp();
      }

      setTimeout(() => {
        if (gameStateRef.current !== "playing") return;
        if (wordIndexRef.current >= wordQueueRef.current.length) {
          setGameState("victory");
          gameStateRef.current = "victory";
          stopAmbient();
          playLevelUp();
          return;
        }
        const nextWord = wordQueueRef.current[wordIndexRef.current];
        wordIndexRef.current++;
        spawnCloudGroup(nextWord, 110);
      }, 600);
    } else {
      hitObstaclesRef.current.add(obstacle.id);
      setHitObstacles(prev => [...prev, obstacle.id]);
      playCloudHit(false);
      setShowWrong(true);
      setTimeout(() => setShowWrong(false), 300);
      comboRef.current = 0;
      setCombo(0);
      
      const newLives = livesRef.current - 1;
      livesRef.current = newLives;
      setLives(newLives);
      if (newLives <= 0) {
        endGame();
      }
    }
  };

  // Unified game loop: move obstacles via DOM directly + detect collisions
  useEffect(() => {
    if (gameState !== "playing") return;

    const gameLoop = () => {
      // Speed increases 5% every level (level increases every 5 correct words)
      const baseSpeed = 0.19 * speedMultiplier;
      // +5% speed for every 2 correctly answered words
      const speed = baseSpeed * Math.pow(1.07, Math.floor(wordsCompletedRef.current / 2));

      // Move obstacles via direct DOM manipulation (no setState per frame)
      const removedIds: string[] = [];
      for (const obs of obstaclesRef.current) {
        obs.x -= speed;
        const el = cloudRefs.current.get(obs.id);
        if (el) {
          el.style.left = `${obs.x}%`;
        }
        if (obs.x <= -25) removedIds.push(obs.id);
      }

      // Only setState when clouds need to be removed from the DOM
      if (removedIds.length > 0) {
        const removedSet = new Set(removedIds);
        obstaclesRef.current = obstaclesRef.current.filter(o => !removedSet.has(o.id));
        for (const id of removedIds) cloudRefs.current.delete(id);
        setObstacles(prev => prev.filter(o => !removedSet.has(o.id)));
      }

      // Collision detection — check against current lane ref
      const lane = playerLaneRef.current;
      for (const obs of obstaclesRef.current) {
        if (collectedStarsRef.current.has(obs.id) || hitObstaclesRef.current.has(obs.id)) continue;
        if (obs.x < 22 && obs.x > 5 && obs.lane === lane) {
          handleCollisionRef.current(obs);
        }
      }

      // Check if correct cloud of active group passed off-screen
      if (activeGroupRef.current !== null && livesRef.current > 0) {
        const activeGroup = activeGroupRef.current;
        const correctObs = obstaclesRef.current.find(o => o.wordGroupId === activeGroup && o.isCorrect);
        
        if (correctObs && !collectedStarsRef.current.has(correctObs.id) && correctObs.x < -10) {
          activeGroupRef.current = null;
          comboRef.current = 0;
          setCombo(0);
          const newLives = livesRef.current - 1;
          livesRef.current = newLives;
          setLives(newLives);
          if (newLives <= 0) {
            endGame();
          } else {
            setTimeout(() => {
              if (gameStateRef.current !== "playing") return;
              if (wordIndexRef.current >= wordQueueRef.current.length) {
                setGameState("victory");
                gameStateRef.current = "victory";
                stopAmbient();
                return;
              }
              const nextWord = wordQueueRef.current[wordIndexRef.current];
              wordIndexRef.current++;
              spawnCloudGroup(nextWord, 110);
            }, 300);
          }
        }
      }

      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoopRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [gameState, endGame, stopAmbient, playCloudHit, playLevelUp, spawnCloudGroup]);

  // Mouse/Touch controls
  const handlePointerMove = useCallback((clientY: number) => {
    if (gameState !== "playing" || !gameAreaRef.current) return;
    
    const rect = gameAreaRef.current.getBoundingClientRect();
    const relativeY = (clientY - rect.top) / rect.height;
    
    const clampedY = Math.max(0.05, Math.min(0.95, relativeY));
    const lane = Math.round((clampedY - 0.05) / 0.225);
    setPlayerLane(Math.max(0, Math.min(4, lane)));
  }, [gameState]);

  useEffect(() => {
    if (gameState !== "playing") return;

    const handleMouseMove = (e: MouseEvent) => handlePointerMove(e.clientY);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) handlePointerMove(e.touches[0].clientY);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "w") setPlayerLane(prev => Math.max(0, prev - 1));
      else if (e.key === "ArrowDown" || e.key === "s") setPlayerLane(prev => Math.min(4, prev + 1));
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [gameState, handlePointerMove]);

  const handleClose = () => {
    stopAmbient();
    if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    setIsOpen(false);
    setGameState("menu");
    setObstacles([]);
    onClose?.();
  };

  const toggleMute = () => {
    setIsMuted(prev => {
      if (prev) startAmbient(); else stopAmbient();
      return !prev;
    });
  };

  const handleOpen = () => {
    if (words.length < 3) return;
    setIsOpen(true);
  };

  useEffect(() => {
    if (autoOpen) handleOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);

  if (words.length < 3) {
    if (autoOpen && !renderTrigger) return null;
    return renderTrigger ? renderTrigger(() => {}) : (
      <Button variant="outline" size="sm" disabled className="opacity-50">
        <Sparkles className="w-4 h-4 mr-1" />
        <span className="hidden sm:inline">Кот-пилот</span>
      </Button>
    );
  }

  const totalWords = words.length;

  return (
    <>
      {renderTrigger ? renderTrigger(handleOpen) : autoOpen ? null : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="bg-gradient-to-r from-purple-500/10 to-violet-500/10 border-purple-500/30 hover:border-purple-500/50 hover:bg-purple-500/20"
        >
          <Sparkles className="w-4 h-4 mr-1 text-purple-500" />
          <span className="hidden sm:inline">Кот-пилот</span>
        </Button>
      )}

      <Dialog open={isOpen} onOpenChange={(o) => { if (!o) handleClose(); else setIsOpen(true); }}>
        <DialogContent 
          className="!left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none w-screen h-screen !rounded-none border-0 p-0 overflow-hidden"
          style={{ backgroundImage: `url(${sunsetSkyBg})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
        >
          <DialogTitle className="sr-only">Игра Кот-пилот - {courseTitle}</DialogTitle>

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
          <div className="absolute top-0 left-0 right-0 z-20 p-4 flex items-center justify-between bg-gradient-to-b from-orange-900/70 to-transparent">
            <div className="flex items-center gap-4">
              <div className="flex gap-1">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Heart key={i} className={`w-6 h-6 ${i < lives ? "text-red-500 fill-red-500" : "text-gray-400"}`} />
                ))}
              </div>
              <Badge variant="secondary" className="bg-yellow-400/90 text-yellow-900">
                <Star className="w-4 h-4 mr-1 fill-yellow-900" />{score}
              </Badge>
              {combo > 1 && (
                <Badge className="bg-orange-500 text-white animate-pulse">x{combo} COMBO!</Badge>
              )}
            </div>
            <div className="flex items-center gap-2 pr-12">
              <Badge variant="outline" className="bg-white/50">
                {wordsCompleted}/{totalWords} слов
              </Badge>
              <Badge variant="outline" className="bg-white/50">Ур. {level}</Badge>
              <Button variant="ghost" size="icon" onClick={toggleMute} aria-label={isMuted ? "Включить звук" : "Выключить звук"} className="h-10 w-10">
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Current word banner */}
          {gameState === "playing" && currentWord && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20">
              <motion.div
                key={currentWord.id + "-" + wordsCompleted}
                initial={{ scale: 0.5, opacity: 0, y: -20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                className={`relative px-8 py-4 rounded-xl font-bold text-2xl shadow-2xl ${
                  showCorrect ? "bg-gradient-to-r from-emerald-500 to-green-500 text-white" : 
                  showWrong ? "bg-gradient-to-r from-red-500 to-rose-500 text-white" : 
                  "bg-gradient-to-r from-slate-800/95 via-slate-700/95 to-slate-800/95 text-white border border-purple-400/30"
                }`}
              >
                <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-purple-400" />
                <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-purple-400" />
                <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-purple-400" />
                <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-purple-400" />
                {currentWord.word}
              </motion.div>
            </div>
          )}

          {/* Game Area */}
          <div ref={gameAreaRef} className="relative w-full h-full overflow-hidden">
            {/* Sky sparkles */}
            <div className="absolute inset-0 pointer-events-none">
              {[...Array(8)].map((_, i) => (
                <motion.div
                  key={i}
                  className={`absolute ${i % 2 === 0 ? 'text-orange-200' : 'text-pink-200'}`}
                  style={{ top: `${10 + Math.random() * 40}%`, left: `${Math.random() * 100}%`, fontSize: 10 + Math.random() * 10 }}
                  animate={{ x: [0, -80, -160], opacity: [0.6, 0.9, 0.4] }}
                  transition={{ duration: 8 + Math.random() * 4, delay: Math.random() * 5, repeat: Infinity, ease: "linear" }}
                >✦</motion.div>
              ))}
            </div>

            {/* Player — Cat pilot */}
            {gameState === "playing" && (
              <motion.div
                className="absolute z-10"
                animate={{ left: ["8%", "12%", "8%"] }}
                transition={{
                  left: { duration: 2, repeat: Infinity, ease: "easeInOut" }
                }}
                style={{ top: catTop, transform: "translateY(-50%)" }}
              >
              <div className="relative">
                  <motion.img 
                    src={catPilot} 
                    alt="Cat pilot" 
                    className="w-56 h-56 object-contain drop-shadow-[0_8px_20px_rgba(255,150,50,0.5)]"
                    style={{ rotate: catRotate }}
                  />
                  <EngineExhaust />
                </div>
              </motion.div>
            )}

            {/* Obstacles — Clouds */}
            <AnimatePresence>
              {obstacles.map(obs => (
                <motion.div
                  key={obs.id}
                  ref={(el) => {
                    if (el) cloudRefs.current.set(obs.id, el);
                    else cloudRefs.current.delete(obs.id);
                  }}
                  className={`absolute z-5 ${
                    collectedStars.includes(obs.id) ? "opacity-0" :
                    hitObstacles.includes(obs.id) ? "opacity-30" : ""
                  }`}
                  style={{ left: `${obs.x}%`, top: `${LANE_POSITIONS[obs.lane]}%`, transform: "translate(-50%, -50%)", willChange: "left" }}
                  initial={{ scale: 0, x: 50 }}
                  animate={{ scale: 1, x: 0 }}
                  exit={{ 
                    scale: [1, 1.3, 0], opacity: [1, 0.8, 0],
                    filter: ["blur(0px)", "blur(4px)", "blur(12px)"],
                    transition: { duration: 0.5, ease: "easeOut" }
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  <motion.div 
                    className={`relative w-48 h-[122px] flex items-center justify-center bg-gradient-to-b ${obs.color} rounded-[60px] shadow-xl`}
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <motion.div className="absolute -top-6 left-6 w-16 h-16 rounded-full bg-gradient-to-b from-white to-gray-100"
                      animate={{ scale: [1, 1.05, 1], y: [0, -2, 0] }} transition={{ duration: 3, repeat: Infinity }} />
                    <motion.div className="absolute -top-10 left-20 w-20 h-20 rounded-full bg-gradient-to-b from-white to-gray-100"
                      animate={{ scale: [1, 1.08, 1], y: [0, -3, 0] }} transition={{ duration: 2.5, repeat: Infinity, delay: 0.3 }} />
                    <motion.div className="absolute -top-5 right-10 w-14 h-14 rounded-full bg-gradient-to-b from-white to-gray-100"
                      animate={{ scale: [1, 1.06, 1], y: [0, -2, 0] }} transition={{ duration: 2.8, repeat: Infinity, delay: 0.6 }} />
                    <span className="relative z-10 text-gray-700 font-bold text-lg text-center px-5 drop-shadow-sm">{obs.text}</span>
                  </motion.div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Touch hint */}
            {gameState === "playing" && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                <motion.div initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 2, duration: 1 }}
                  className="bg-white/80 px-4 py-2 rounded-full shadow-lg text-sm text-gray-600">
                  👆 Двигай пальцем или мышкой — влетай в правильное облако!
                </motion.div>
              </div>
            )}

            {/* Menu */}
            {gameState === "menu" && (
              <div className="absolute inset-0 flex items-center justify-center bg-orange-900/50 backdrop-blur-sm">
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className="text-center p-8 bg-white/95 rounded-3xl shadow-2xl max-w-md border-4 border-orange-200">
                  <div className="mb-6">
                    <img src={catPilot} alt="Cat pilot" className="w-28 h-28 mx-auto object-contain" />
                  </div>
                  <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-orange-500 to-amber-500 bg-clip-text text-transparent">Кот-пилот</h2>
                  <p className="text-gray-600 mb-4">Пролети сквозь все {totalWords} облаков с правильными переводами!</p>
                  <div className="text-sm text-gray-500 mb-6 p-3 bg-orange-50 rounded-lg">
                    <p>👆 Двигай мышкой или пальцем</p>
                    <p>☁️ Влетай в облака с правильными переводами</p>
                  </div>
                  <Button size="lg" onClick={startGame} className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-lg px-8">
                    <Play className="w-5 h-5 mr-2" />Начать полёт
                  </Button>
                </motion.div>
              </div>
            )}

            {/* Victory */}
            {gameState === "victory" && (
              <div className="absolute inset-0 flex items-center justify-center bg-orange-900/50 backdrop-blur-sm">
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className="text-center p-8 bg-white/95 rounded-3xl shadow-2xl max-w-md border-4 border-yellow-300">
                  <img src={catPilot} alt="Cat pilot" className="w-24 h-24 mx-auto mb-4 object-contain" />
                  <Trophy className="w-12 h-12 mx-auto text-yellow-500 mb-2" />
                  <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-yellow-500 to-amber-500 bg-clip-text text-transparent">Все слова пройдены!</h2>
                  <div className="space-y-2 mb-6">
                    <p className="text-2xl font-bold text-yellow-600"><Star className="w-6 h-6 inline mr-1 fill-yellow-500" />{score} очков</p>
                    <p className="text-gray-600">Слов: {wordsCompleted}/{totalWords}</p>
                    <p className="text-gray-600">Макс. комбо: {maxCombo}</p>
                  </div>
                  <div className="flex gap-3 justify-center">
                    <Button onClick={handleClose} className="bg-orange-600 text-white hover:bg-orange-700 border-0 font-semibold shadow-md">Закрыть</Button>
                    <Button onClick={startGame} className="bg-gradient-to-r from-orange-500 to-amber-500">
                      <RotateCcw className="w-4 h-4 mr-2" />Ещё раз
                    </Button>
                  </div>
                </motion.div>
              </div>
            )}

            {/* Game Over */}
            {gameState === "gameover" && (
              <div className="absolute inset-0 flex items-center justify-center bg-orange-900/50 backdrop-blur-sm">
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className="text-center p-8 bg-white/95 rounded-3xl shadow-2xl max-w-md border-4 border-orange-200">
                  <img src={catPilot} alt="Cat pilot" className="w-24 h-24 mx-auto mb-4 object-contain" />
                  <Trophy className="w-12 h-12 mx-auto text-yellow-500 mb-2" />
                  <h2 className="text-3xl font-bold mb-2 bg-gradient-to-r from-orange-500 to-amber-500 bg-clip-text text-transparent">Полёт окончен!</h2>
                  <div className="space-y-2 mb-6">
                    <p className="text-2xl font-bold text-yellow-600"><Star className="w-6 h-6 inline mr-1 fill-yellow-500" />{score} очков</p>
                    <p className="text-gray-600">Слов: {wordsCompleted}/{totalWords}</p>
                    <p className="text-gray-600">Макс. комбо: {maxCombo}</p>
                  </div>
                  <div className="flex gap-3 justify-center">
                    <Button onClick={handleClose} className="bg-orange-600 text-white hover:bg-orange-700 border-0 font-semibold shadow-md">Закрыть</Button>
                    <Button onClick={startGame} className="bg-gradient-to-r from-orange-500 to-amber-500">
                      <RotateCcw className="w-4 h-4 mr-2" />Ещё раз
                    </Button>
                  </div>
                </motion.div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
