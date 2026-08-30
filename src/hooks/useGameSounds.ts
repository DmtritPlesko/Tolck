import { useRef, useCallback, useEffect } from "react";
import { soundManager } from "@/lib/soundManager";

// Web Audio API hook for retro game sounds
export const useGameSounds = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const bgMusicGainRef = useRef<GainNode | null>(null);
  const bgMusicOscillators = useRef<OscillatorNode[]>([]);
  const isMusicPlayingRef = useRef(false);
  const isUnlockedRef = useRef(false);

  // Initialize and unlock audio context
  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    const ctx = audioContextRef.current;
    
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    
    // Play silent buffer to unlock on iOS (only once)
    if (!isUnlockedRef.current) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        isUnlockedRef.current = true;
      } catch (e) {
        // Ignore errors
      }
    }
    
    return ctx;
  }, []);

  // Laser/shoot sound - short zap
  const playShoot = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.1);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.1);
  }, [initAudio]);

  // Explosion sound - noise burst
  const playExplosion = useCallback((success: boolean) => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Create noise buffer
    const bufferSize = ctx.sampleRate * 0.3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // Filter for different sounds
    const filter = ctx.createBiquadFilter();
    filter.type = success ? "highpass" : "lowpass";
    filter.frequency.setValueAtTime(success ? 500 : 300, now);
    filter.frequency.exponentialRampToValueAtTime(success ? 2000 : 100, now + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(success ? 0.2 : 0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.3);

    // Add tonal component for success
    if (success) {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15);
      
      oscGain.gain.setValueAtTime(0.1, now);
      oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }, [initAudio]);

  // Start background space music - ambient drone
  const startBgMusic = useCallback(() => {
    if (isMusicPlayingRef.current) return;
    
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Create master gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.08, now + 2);
    masterGain.connect(ctx.destination);
    bgMusicGainRef.current = masterGain;

    // Base drone
    const bassDrone = ctx.createOscillator();
    bassDrone.type = "sine";
    bassDrone.frequency.setValueAtTime(55, now);
    
    const bassGain = ctx.createGain();
    bassGain.gain.setValueAtTime(0.4, now);
    bassDrone.connect(bassGain);
    bassGain.connect(masterGain);
    bassDrone.start(now);
    bgMusicOscillators.current.push(bassDrone);

    // Pad oscillators for ambient texture
    const padFreqs = [110, 165, 220, 330];
    padFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      
      // Slow frequency modulation
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.1 + i * 0.05, now);
      lfoGain.gain.setValueAtTime(2, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      bgMusicOscillators.current.push(lfo);
      
      osc.frequency.setValueAtTime(freq, now);
      
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15 - i * 0.02, now);
      
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      bgMusicOscillators.current.push(osc);
    });

    // Add subtle high frequency shimmer
    const shimmer = ctx.createOscillator();
    shimmer.type = "sine";
    shimmer.frequency.setValueAtTime(880, now);
    
    const shimmerLfo = ctx.createOscillator();
    const shimmerLfoGain = ctx.createGain();
    shimmerLfo.frequency.setValueAtTime(0.2, now);
    shimmerLfoGain.gain.setValueAtTime(0.003, now);
    shimmerLfo.connect(shimmerLfoGain);
    
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(0, now);
    
    // Amplitude modulation for shimmer
    shimmerLfoGain.connect(shimmerGain.gain);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(masterGain);
    
    shimmer.start(now);
    shimmerLfo.start(now);
    bgMusicOscillators.current.push(shimmer, shimmerLfo);

    isMusicPlayingRef.current = true;
  }, [initAudio]);

  // Stop background music
  const stopBgMusic = useCallback(() => {
    if (!isMusicPlayingRef.current) return;
    
    const ctx = audioContextRef.current;
    if (ctx && bgMusicGainRef.current) {
      const now = ctx.currentTime;
      bgMusicGainRef.current.gain.linearRampToValueAtTime(0, now + 0.5);
      
      // Stop oscillators after fade out
      setTimeout(() => {
        bgMusicOscillators.current.forEach(osc => {
          try {
            osc.stop();
          } catch (e) {
            // Already stopped
          }
        });
        bgMusicOscillators.current = [];
        bgMusicGainRef.current = null;
        isMusicPlayingRef.current = false;
      }, 600);
    }
  }, []);

  // Level up sound
  const playLevelUp = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      const startTime = now + i * 0.1;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.15, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.3);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + 0.3);
    });
  }, [initAudio]);

  // Game over sound
  const playGameOver = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    const notes = [392, 349.23, 329.63, 261.63]; // G4, F4, E4, C4
    
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      
      const startTime = now + i * 0.2;
      gain.gain.setValueAtTime(0.2, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }, [initAudio]);

  // Correct answer sound - delegates to centralized SoundManager
  const playCorrect = useCallback(() => {
    soundManager.play('correct');
  }, []);

  // Wrong answer sound - delegates to centralized SoundManager  
  const playWrong = useCallback(() => {
    soundManager.play('wrong');
  }, []);

  // Click/tap sound - delegates to centralized SoundManager
  const playClick = useCallback(() => {
    soundManager.play('click');
  }, []);

  // Complete/finish sound - delegates to centralized SoundManager
  const playComplete = useCallback(() => {
    soundManager.play('complete');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopBgMusic();
      // Don't close audio context to allow reuse
    };
  }, [stopBgMusic]);

  return {
    playShoot,
    playExplosion,
    startBgMusic,
    stopBgMusic,
    playLevelUp,
    playGameOver,
    playCorrect,
    playWrong,
    playClick,
    playComplete,
  };
};
