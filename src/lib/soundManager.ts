/**
 * Centralized Sound Manager
 * 
 * Cohesive micro-interaction sound system using Web Audio API.
 * All sounds share a consistent tonal palette (C major / warm chimes).
 * 
 * Design principles:
 * - Short (150–400ms), soft attack, no harsh frequencies
 * - Glass chime / warm pluck / ambient sparkle aesthetic
 * - Non-punitive wrong sounds, rewarding correct sounds
 * - Single AudioContext, unlocked on first interaction
 * 
 * Usage:
 *   soundManager.play('correct')
 *   soundManager.play('next')
 *   soundManager.setVolume(0.5)
 */

type SoundEvent =
  | 'correct'
  | 'wrong'
  | 'complete'
  | 'next'
  | 'click'
  | 'dragStart'
  | 'dropSuccess'
  | 'dropFail';

class SoundManager {
  private ctx: AudioContext | null = null;
  private isUnlocked = false;
  private _volume = 0.7; // global volume 0–1
  private _muted = false;

  /** Lazily create & unlock AudioContext */
  private getContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    // Silent buffer unlock for iOS (once)
    if (!this.isUnlocked) {
      try {
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        this.isUnlocked = true;
      } catch (_) {
        // ignore
      }
    }

    return this.ctx;
  }

  /** Master gain multiplier */
  private get vol(): number {
    return this._muted ? 0 : this._volume;
  }

  /** Create gain connected to destination */
  private gain(ctx: AudioContext, value: number, time: number): GainNode {
    const g = ctx.createGain();
    g.gain.setValueAtTime(value * this.vol, time);
    g.connect(ctx.destination);
    return g;
  }

  // ── Public API ──────────────────────────────────────

  setVolume(v: number) {
    this._volume = Math.max(0, Math.min(1, v));
  }

  getVolume(): number {
    return this._volume;
  }

  setMuted(m: boolean) {
    this._muted = m;
  }

  isMuted(): boolean {
    return this._muted;
  }

  /** Unlock audio context — call on first user interaction */
  unlock() {
    this.getContext();
  }

  play(event: SoundEvent) {
    if (this._muted) return;

    switch (event) {
      case 'correct':
        return this.playCorrect();
      case 'wrong':
        return this.playWrong();
      case 'complete':
        return this.playComplete();
      case 'next':
        return this.playNext();
      case 'click':
        return this.playClick();
      case 'dragStart':
        return this.playDragStart();
      case 'dropSuccess':
        return this.playDropSuccess();
      case 'dropFail':
        return this.playDropFail();
    }
  }

  // ── Sound Implementations ───────────────────────────

  /**
   * Correct answer — warm, rewarding, slightly magical
   * Two-note ascending chime (C5→G5) + sparkle overtone
   * ~300ms, sine wave, soft attack
   */
  private playCorrect() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    // Primary: ascending perfect fifth
    const notes = [523.25, 783.99]; // C5, G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const start = t + i * 0.09;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.18 * v, start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });

    // Sparkle: high sine overtone
    const sp = ctx.createOscillator();
    const sg = ctx.createGain();
    sp.type = 'sine';
    sp.frequency.setValueAtTime(1567.98, t + 0.12); // G6
    sg.gain.setValueAtTime(0, t + 0.12);
    sg.gain.linearRampToValueAtTime(0.06 * v, t + 0.14);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    sp.connect(sg);
    sg.connect(ctx.destination);
    sp.start(t + 0.12);
    sp.stop(t + 0.4);
  }

  /**
   * Wrong answer — soft, low, non-punitive
   * Single descending triangle tone (E4→C4), no buzz/noise
   * ~250ms
   */
  private playWrong() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(329.63, t); // E4
    osc.frequency.exponentialRampToValueAtTime(261.63, t + 0.22); // → C4

    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12 * v, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  /**
   * Exercise/lesson complete — triumphant but calm
   * Ascending arpeggio C5→E5→G5→C6
   * ~500ms total
   */
  private playComplete() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const start = t + i * 0.1;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.14 * v, start + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });

    // Shimmer tail
    const sh = ctx.createOscillator();
    const shg = ctx.createGain();
    sh.type = 'sine';
    sh.frequency.setValueAtTime(2093, t + 0.35); // C7
    shg.gain.setValueAtTime(0, t + 0.35);
    shg.gain.linearRampToValueAtTime(0.04 * v, t + 0.37);
    shg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    sh.connect(shg);
    shg.connect(ctx.destination);
    sh.start(t + 0.35);
    sh.stop(t + 0.6);
  }

  /**
   * Next button — soft, uplifting transition
   * Single warm chime, subtle sparkle
   * ~200ms
   */
  private playNext() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    // Primary tone: warm G5
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(783.99, t); // G5
    osc.frequency.linearRampToValueAtTime(830.61, t + 0.15); // slight rise to Ab5

    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.1 * v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);

    // Subtle sparkle overtone
    const sp = ctx.createOscillator();
    const sg = ctx.createGain();
    sp.type = 'sine';
    sp.frequency.setValueAtTime(1567.98, t + 0.03); // G6
    sg.gain.setValueAtTime(0, t + 0.03);
    sg.gain.linearRampToValueAtTime(0.04 * v, t + 0.045);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    sp.connect(sg);
    sg.connect(ctx.destination);
    sp.start(t + 0.03);
    sp.stop(t + 0.2);
  }

  /**
   * Click / tap — minimal UI feedback
   * Very short sine ping
   * ~60ms
   */
  private playClick() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t); // A5

    g.gain.setValueAtTime(0.06 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  /**
   * Drag start — subtle "lift" feeling
   * Quick ascending sine blip
   * ~100ms
   */
  private playDragStart() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, t);
    osc.frequency.linearRampToValueAtTime(900, t + 0.08);

    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07 * v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  /**
   * Drop success — soft confirmation, same as correct but quieter/shorter
   * ~180ms
   */
  private playDropSuccess() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, t); // E5
    osc.frequency.linearRampToValueAtTime(783.99, t + 0.08); // → G5

    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.1 * v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  /**
   * Drop fail — gentle neutral feedback
   * Low muted pluck, not a buzzer
   * ~150ms
   */
  private playDropFail() {
    const ctx = this.getContext();
    const t = ctx.currentTime;
    const v = this.vol;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(349.23, t); // F4
    osc.frequency.exponentialRampToValueAtTime(293.66, t + 0.12); // → D4

    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.08 * v, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }
}

/** Singleton instance */
export const soundManager = new SoundManager();
