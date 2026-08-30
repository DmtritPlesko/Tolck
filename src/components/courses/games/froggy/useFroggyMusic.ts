import { useEffect, useRef } from "react";

/**
 * Gentle ambient background music for the Froggy game.
 * Pure Web Audio API (no assets): soft pentatonic arpeggio in C major over a warm pad.
 */
export function useFroggyMusic(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const AC: typeof AudioContext =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;

    const ctx = ctxRef.current ?? new AC();
    ctxRef.current = ctx;
    void ctx.resume();

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.085, ctx.currentTime + 2);

    // warm pad (two detuned low voices)
    const pads = [130.81, 196.0].map((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "sine";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = 900;
      gain.gain.value = 0.16;
      osc.connect(filter).connect(gain).connect(master);
      osc.start();
      return { osc, gain };
    });

    // pentatonic melody notes (C major pentatonic, two octaves)
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 783.99, 659.25];
    let step = 0;

    const playNote = () => {
      if (ctx.state !== "running") return;
      const freq = notes[step % notes.length];
      step += 1;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 1.2);
    };

    playNote();
    const interval = window.setInterval(playNote, 900);

    stopRef.current = () => {
      window.clearInterval(interval);
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0.0001, t + 0.6);
      pads.forEach(({ osc }) => {
        try {
          osc.stop(t + 0.8);
        } catch {
          /* already stopped */
        }
      });
      window.setTimeout(() => master.disconnect(), 1000);
    };

    return () => {
      stopRef.current?.();
      stopRef.current = null;
    };
  }, [enabled]);

  useEffect(
    () => () => {
      stopRef.current?.();
      void ctxRef.current?.close();
      ctxRef.current = null;
    },
    []
  );
}
