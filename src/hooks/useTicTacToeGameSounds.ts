import { useRef, useCallback, useEffect } from "react";

/**
 * Playful melodic sounds for TicTacToe game with Capybara mascot
 * Theme: Bouncy, mischievous, fun - G major
 */
export const useTicTacToeGameSounds = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const musicNodesRef = useRef<OscillatorNode[]>([]);
  const musicSchedulerRef = useRef<number | null>(null);
  const musicStartTimeRef = useRef(0);
  const musicStepRef = useRef(0);
  const isMusicPlayingRef = useRef(false);

  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    const ctx = audioContextRef.current;
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    return ctx;
  }, []);

  // Cheerful, soft background music — C major progression (C – G – Am – F),
  // bell-like triangle melody, gentle sine pad and bass. No harsh transients:
  // every note has a slow attack and a long release so it always feels warm
  // and friendly, never percussive.
  const scheduleMusicNote = useCallback(
    (freq: number, startOffset: number, duration: number, peakGain: number, type: OscillatorType = "triangle") => {
      const ctx = audioContextRef.current;
      const master = musicGainRef.current;
      if (!ctx || !master) return;
      const t0 = musicStartTimeRef.current + startOffset;

      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.15, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
      musicNodesRef.current.push(osc);
    },
    []
  );

  const startMusic = useCallback(() => {
    if (isMusicPlayingRef.current) return;

    const ctx = initAudio();
    const now = ctx.currentTime;

    // Master gain with gentle fade in (kept quiet so it stays pleasant).
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.08, now + 1.2);
    masterGain.connect(ctx.destination);
    musicGainRef.current = masterGain;

    musicStartTimeRef.current = now + 0.05;
    musicStepRef.current = 0;
    isMusicPlayingRef.current = true;

    // Note frequencies (Hz). Major-only intervals → always sounds happy.
    const N = {
      C3: 130.81, E3: 164.81, G3: 196.0, A3: 220.0, F3: 174.61,
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0,
      A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99,
    };

    // Four-bar progression of bouncy arpeggios over a soft pad + bass.
    // Each bar is 4 beats at 96 BPM → 2.5s per bar, 10s loop.
    const beat = 60 / 96;
    const barLen = beat * 4;
    const loopLen = barLen * 4;

    type Bar = { bass: number; pad: number[]; melody: number[] };
    const progression: Bar[] = [
      { bass: N.C3, pad: [N.C4, N.E4, N.G4], melody: [N.C5, N.E5, N.G5, N.E5] }, // C
      { bass: N.G3, pad: [N.G3, N.B4, N.D5], melody: [N.G4, N.B4, N.D5, N.B4] }, // G
      { bass: N.A3, pad: [N.A3, N.C5, N.E5], melody: [N.A4, N.C5, N.E5, N.C5] }, // Am
      { bass: N.F3, pad: [N.F3, N.A4, N.C5], melody: [N.F4, N.A4, N.C5, N.A4] }, // F
    ];

    const scheduleLoop = (loopIndex: number) => {
      const loopStart = loopIndex * loopLen;
      progression.forEach((bar, barIdx) => {
        const barStart = loopStart + barIdx * barLen;

        // Soft sine bass — one long note per bar.
        scheduleMusicNote(bar.bass, barStart, barLen * 0.95, 0.07, "sine");

        // Warm pad — chord held for the bar at very low volume.
        bar.pad.forEach((f, i) => {
          scheduleMusicNote(f, barStart, barLen * 0.95, 0.035 - i * 0.005, "sine");
        });

        // Bell-like melody — four soft triangle notes per bar.
        bar.melody.forEach((f, i) => {
          scheduleMusicNote(f, barStart + i * beat, beat * 0.9, 0.045, "triangle");
        });
      });
    };

    // Schedule first loop immediately + the next one, then keep refilling.
    scheduleLoop(0);
    scheduleLoop(1);
    musicStepRef.current = 2;

    const ctxRef = ctx;
    musicSchedulerRef.current = window.setInterval(() => {
      if (!isMusicPlayingRef.current) return;
      const lookahead = musicStartTimeRef.current + musicStepRef.current * loopLen;
      // When the next loop is < 3s away, queue it.
      if (lookahead - ctxRef.currentTime < 3) {
        scheduleLoop(musicStepRef.current);
        musicStepRef.current += 1;
      }
    }, 750);
  }, [initAudio, scheduleMusicNote]);

  const stopMusic = useCallback(() => {
    if (!isMusicPlayingRef.current) return;

    if (musicSchedulerRef.current !== null) {
      clearInterval(musicSchedulerRef.current);
      musicSchedulerRef.current = null;
    }

    musicNodesRef.current.forEach((node) => {
      try { node.stop(); } catch (e) {}
    });
    musicNodesRef.current = [];

    if (audioContextRef.current && musicGainRef.current) {
      const now = audioContextRef.current.currentTime;
      musicGainRef.current.gain.cancelScheduledValues(now);
      musicGainRef.current.gain.setValueAtTime(musicGainRef.current.gain.value, now);
      musicGainRef.current.gain.linearRampToValueAtTime(0, now + 0.4);
    }

    isMusicPlayingRef.current = false;
  }, []);



  const playPlace = useCallback((isX: boolean) => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isX ? 880 : 659.25, now);
    osc.frequency.exponentialRampToValueAtTime(isX ? 1046.5 : 783.99, now + 0.1);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }, [initAudio]);

  const playCorrect = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      const t = now + i * 0.08;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }, [initAudio]);

  const playWrong = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(330, now + 0.25);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }, [initAudio]);

  const playWin = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      const t = now + i * 0.12;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }, [initAudio]);

  const playLose = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      const t = now + i * 0.2;
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    });
  }, [initAudio]);

  const playDraw = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33];
    notes.forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    });
  }, [initAudio]);

  const playThinking = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(440 + i * 110, now);
      const t = now + i * 0.15;
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }, [initAudio]);

  useEffect(() => {
    return () => { stopMusic(); };
  }, [stopMusic]);

  return {
    startMusic,
    stopMusic,
    playPlace,
    playCorrect,
    playWrong,
    playWin,
    playLose,
    playDraw,
    playThinking,
  };
};
