import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useExerciseSounds } from "@/hooks/useExerciseSounds";
import { GameHeader } from "./GameHeader";
import { GameScene } from "./GameScene";
import { QuestionPanel } from "./QuestionPanel";
import { FroggyMenu } from "./FroggyMenu";
import { useFroggyMusic } from "./useFroggyMusic";
import { GameResult } from "./GameResult";
import { FROG_START, SHORE_POINT, generateForwardPads, type ScenePoint } from "./layout";
import {
  DEFAULT_FROGGY_SETTINGS,
  type FroggyGameSettings,
  type FroggyQuestion,
  type FroggyQuestionResult,
  type FroggySessionResult,
} from "./types";
import { scoreForAnswer, summarize } from "@/services/froggyGameService";

export interface FroggyGameProps {
  /** Questions come from the exercise/AI layer — never hardcoded here. */
  questions: FroggyQuestion[];
  settings?: Partial<FroggyGameSettings>;
  onFinish?: (result: Omit<FroggySessionResult, "userId" | "lessonId" | "moduleId" | "gameId">) => void;
  onExit?: () => void;
  onContinue?: () => void;
  attemptNumber?: number;
}

export function FroggyGame({
  questions,
  settings: settingsOverride,
  onFinish,
  onExit,
  onContinue,
  attemptNumber,
}: FroggyGameProps) {
  const [settings, setSettings] = useState<FroggyGameSettings>(() => ({
    ...DEFAULT_FROGGY_SETTINGS,
    ...settingsOverride,
  }));
  useEffect(() => {
    setSettings((prev) => ({ ...prev, ...settingsOverride }));
  }, [settingsOverride]);

  const [phase, setPhase] = useState<"menu" | "play">("menu");

  /** ambient background music while the game is open */
  useFroggyMusic(settings.enableSound);

  const activeQuestions = useMemo(
    () => questions.slice(0, settings.questionsCount || questions.length),
    [questions, settings.questionsCount]
  );

  const { onCorrectAnswer, onWrongAnswer, onExerciseComplete } = useExerciseSounds();

  const [runId, setRunId] = useState(0);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [reveal, setReveal] = useState(false);
  const [locked, setLocked] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(settings.lives);
  const [seconds, setSeconds] = useState(0);
  const [soundOn, setSoundOn] = useState(settings.enableSound);
  const [finished, setFinished] = useState(false);
  const [turnLeft, setTurnLeft] = useState<number | null>(null);

  // Spatial state of the pond scene
  const [frog, setFrog] = useState<ScenePoint>(FROG_START);
  const [pads, setPads] = useState<ScenePoint[]>([]);
  const [jumpKey, setJumpKey] = useState(0);
  const [sceneKey, setSceneKey] = useState(0);
  const [onShore, setOnShore] = useState(false);

  const resultsRef = useRef<FroggyQuestionResult[]>([]);
  const attemptsRef = useRef(0);
  const questionStartRef = useRef<number>(Date.now());
  const startedAtRef = useRef<Date>(new Date());
  const finalRef = useRef<ReturnType<typeof summarize> | null>(null);

  const question = activeQuestions[index];

  // reset on new run / questions change
  useEffect(() => {
    setIndex(0);
    setSelectedId(null);
    setWrongIds([]);
    setReveal(false);
    setLocked(false);
    setHint(null);
    setScore(0);
    setLives(settings.lives);
    setSeconds(0);
    setFinished(false);
    setTurnLeft(settings.turnSeconds > 0 ? settings.turnSeconds : null);
    setFrog(FROG_START);
    setOnShore(false);
    setSceneKey(0);
    setPads(generateForwardPads(activeQuestions[0]?.answers.length || 3));
    resultsRef.current = [];
    attemptsRef.current = 0;
    startedAtRef.current = new Date();
    questionStartRef.current = Date.now();
    finalRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuestions, runId, settings.lives, settings.turnSeconds]);

  // timer
  useEffect(() => {
    if (!settings.enableTimer || finished || phase !== "play") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [settings.enableTimer, finished, runId, phase]);

  const playAudio = useCallback((url: string) => {
    try {
      const audio = new Audio(url);
      void audio.play();
    } catch {
      /* ignore */
    }
  }, []);

  const finish = useCallback(() => {
    const final = summarize({
      questions: activeQuestions,
      results: resultsRef.current,
      score,
      startedAt: startedAtRef.current,
      finishedAt: new Date(),
    });
    finalRef.current = final;
    setFinished(true);
    if (soundOn) onExerciseComplete();
    onFinish?.(final);
  }, [activeQuestions, score, soundOn, onExerciseComplete, onFinish]);

  // keep latest finish in a ref so timeouts use fresh score
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  /** Move to the next question, regenerating pads around the frog's new spot. */
  const advance = useCallback(
    (_origin?: ScenePoint) => {
      const isLast = index >= activeQuestions.length - 1;
      setReveal(false);
      setHint(null);
      setSelectedId(null);
      setWrongIds([]);
      setLocked(false);
      attemptsRef.current = 0;
      questionStartRef.current = Date.now();
      if (isLast) {
        setIndex(activeQuestions.length);
        finishRef.current?.();
        return;
      }
      const next = activeQuestions[index + 1];
      setPads(generateForwardPads(next?.answers.length || 3));
      // the frog keeps its home spot at the bottom: the pond scrolls down,
      // so every jump is always forward (upwards on screen)
      setFrog(FROG_START);
      setSceneKey((k) => k + 1);
      setIndex((i) => i + 1);
    },
    [activeQuestions, index]
  );

  /** turn timer: reset on every new question */
  useEffect(() => {
    setTurnLeft(settings.turnSeconds > 0 ? settings.turnSeconds : null);
  }, [index, runId, settings.turnSeconds]);

  /** turn timer: countdown */
  useEffect(() => {
    if (phase !== "play" || finished || locked || settings.turnSeconds <= 0) return;
    const t = setInterval(() => setTurnLeft((v) => (v === null ? v : Math.max(0, v - 1))), 1000);
    return () => clearInterval(t);
  }, [phase, finished, locked, settings.turnSeconds, index, runId]);

  /** keep latest advance in a ref so timeouts always use fresh state */
  const advanceRef = useRef(advance);
  useEffect(() => {
    advanceRef.current = advance;
  }, [advance]);

  /** turn timer expired — the frog loses a life (guarded so it fires exactly once) */
  const timedOutRef = useRef<string | null>(null);
  useEffect(() => {
    timedOutRef.current = null;
  }, [index, runId]);

  useEffect(() => {
    if (phase !== "play" || finished || locked || turnLeft !== 0 || !question) return;
    if (timedOutRef.current === question.id) return;
    timedOutRef.current = question.id;

    const remaining = Math.max(0, lives - 1);
    setLives(remaining);
    setLocked(true);
    setReveal(true);
    if (soundOn) onWrongAnswer();
    const correct = question.answers.find((a) => a.isCorrect);
    setHint(`Время вышло! Правильный ответ: ${correct?.text ?? ""}`);
    resultsRef.current = [
      ...resultsRef.current,
      {
        questionId: question.id,
        selectedAnswer: "",
        correctAnswer: correct?.text ?? "",
        isCorrect: false,
        attempts: attemptsRef.current + 1,
        responseTime: Date.now() - questionStartRef.current,
      },
    ];
    window.setTimeout(() => {
      if (remaining <= 0) {
        finishRef.current?.();
        return;
      }
      advanceRef.current?.();
    }, 1300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnLeft, phase, finished, locked, question, lives, soundOn]);

  const handleSelect = (answerId: string) => {
    if (!question || locked || finished) return;
    const pos = question.answers.findIndex((a) => a.id === answerId);
    const answer = question.answers[pos];
    if (!answer || wrongIds.includes(answerId)) return;

    const target = pads[pos] || FROG_START;
    const origin = frog;
    attemptsRef.current += 1;
    setSelectedId(answerId);
    setLocked(true);

    // The frog always physically jumps to the chosen lily pad.
    setFrog(target);
    setJumpKey((k) => k + 1);

    if (!answer.isCorrect) {
      const remaining = Math.max(0, lives - 1);
      setLives(remaining);
      const recordMiss = () => {
        resultsRef.current = [
          ...resultsRef.current,
          {
            questionId: question.id,
            selectedAnswer: answer.text,
            correctAnswer: question.answers.find((a) => a.isCorrect)?.text ?? "",
            isCorrect: false,
            attempts: attemptsRef.current,
            responseTime: Date.now() - questionStartRef.current,
          },
        ];
      };

      setTimeout(() => {
        if (soundOn) onWrongAnswer();
        setWrongIds((prev) => [...prev, answerId]);
        const correct = question.answers.find((a) => a.isCorrect);
        setHint(
          settings.allowRetry && remaining > 0
            ? "Не та кочка — попробуй ещё раз!"
            : `Правильный ответ: ${correct?.text ?? ""}`
        );
        // the frog bounces back to the pad it jumped from
        setFrog(origin);
        setJumpKey((k) => k + 1);
      }, 640);

      setTimeout(() => {
        if (remaining <= 0) {
          recordMiss();
          finishRef.current?.();
          return;
        }
        if (settings.allowRetry) {
          setSelectedId(null);
          setLocked(false);
        } else {
          setReveal(true);
          recordMiss();
          setTimeout(() => advance(origin), 1100);
        }
      }, 1150);
      return;
    }

    const responseTime = Date.now() - questionStartRef.current;
    const gained = scoreForAnswer(settings, responseTime, attemptsRef.current);
    resultsRef.current = [
      ...resultsRef.current,
      {
        questionId: question.id,
        selectedAnswer: answer.text,
        correctAnswer: answer.text,
        isCorrect: true,
        attempts: attemptsRef.current,
        responseTime,
      },
    ];
    setScore((s) => s + gained);

    const isLast = index >= activeQuestions.length - 1;

    setTimeout(() => {
      if (soundOn) onCorrectAnswer();
      setReveal(true);
      setHint(isLast ? "Лягушка добралась до берега! 🎉" : "Отлично! Лягушка на кувшинке 🎉");
    }, 600);

    if (isLast) {
      // final jump: the frog leaves the pond and lands on the shore
      setTimeout(() => {
        setOnShore(true);
        setFrog(SHORE_POINT);
        setJumpKey((k) => k + 1);
      }, 900);
      setTimeout(() => advance(), 2200);
      return;
    }

    setTimeout(() => advance(), 1250);
  };

  // keyboard: 1..4 / a..d
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (finished || locked) return;
      const q = activeQuestions[index];
      if (!q) return;
      const key = e.key.toLowerCase();
      const numeric = "1234".indexOf(key);
      const alpha = "abcd".indexOf(key);
      const pos = numeric >= 0 ? numeric : alpha;
      if (pos >= 0 && q.answers[pos]) handleSelect(q.answers[pos].id);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, locked, finished, activeQuestions, pads, lives]);

  if (activeQuestions.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Недостаточно материала для игры «Лягушка».
      </div>
    );
  }

  if (phase === "menu") {
    return (
      <div className="h-full w-full bg-gradient-to-b from-sky-300 via-cyan-300 to-emerald-300">
        <FroggyMenu
          settings={settings}
          questionsAvailable={activeQuestions.length}
          onChange={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
          onStart={() => {
            setSoundOn(settings.enableSound);
            setRunId((r) => r + 1);
            setPhase("play");
          }}
          onExit={onExit}
        />
      </div>
    );
  }

  if (finished && finalRef.current) {
    const f = finalRef.current;
    return (
      <div className="flex h-full w-full items-center justify-center overflow-y-auto bg-gradient-to-b from-sky-300 via-cyan-300 to-emerald-300 p-4">
      <GameResult
        totalQuestions={f.totalQuestions}
        correctAnswers={f.correctAnswers}
        accuracy={f.accuracy}
        score={f.score}
        duration={f.duration}
        attemptNumber={attemptNumber}
        onRetry={() => {
          setRunId((r) => r + 1);
          setPhase("menu");
        }}
        onContinue={onContinue}
        onExit={onExit}
      />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col gap-2 bg-gradient-to-b from-sky-300 via-cyan-300 to-emerald-200 p-2 sm:p-3">
      <GameHeader
        current={index}
        total={activeQuestions.length}
        score={score}
        seconds={seconds}
        showTimer={settings.enableTimer}
        soundOn={soundOn}
        lives={lives}
        maxLives={settings.lives}
        turnLeft={settings.turnSeconds > 0 ? turnLeft : null}
        turnTotal={settings.turnSeconds}
        onToggleSound={() => setSoundOn((v) => !v)}
        onBack={onExit}
        onMenu={() => setPhase("menu")}
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={question?.id}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.2 }}
        >
          {question && (
            <QuestionPanel
              question={question}
              index={index}
              total={activeQuestions.length}
              hint={hint}
              onPlayAudio={playAudio}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <div className="min-h-0 flex-1">
      {question && (
        <GameScene
          fill
          answers={question.answers}
          positions={pads}
          frog={frog}
          selectedId={selectedId}
          wrongIds={wrongIds}
          revealCorrect={reveal}
          locked={locked}
          jumpKey={jumpKey}
          sceneKey={sceneKey}
          showShore={index >= activeQuestions.length - 1}
          onShore={onShore}
          onSelect={handleSelect}
        />
      )}
      </div>
    </div>
  );
}
