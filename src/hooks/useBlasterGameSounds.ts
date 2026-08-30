import { useRef, useCallback, useEffect } from "react";

// Epic melodic sounds for the Blaster space game - cosmic adventure theme
export const useBlasterGameSounds = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const isUnlockedRef = useRef(false);
  
  // Background music nodes
  const musicGainRef = useRef<GainNode | null>(null);
  const musicNodesRef = useRef<OscillatorNode[]>([]);
  const isMusicPlayingRef = useRef(false);

  // Initialize and unlock audio context
  const initAudio = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    
    const ctx = audioContextRef.current;
    
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    
    // Play silent buffer to unlock on iOS
    if (!isUnlockedRef.current) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        isUnlockedRef.current = true;
      } catch (e) {}
    }
    
    return ctx;
  }, []);

  // Start epic space adventure music with melodic synth arpeggios
  const startMusic = useCallback(() => {
    if (isMusicPlayingRef.current) return;
    
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Master gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.07, now + 2);
    masterGain.connect(ctx.destination);
    musicGainRef.current = masterGain;

    // Deep space bass drone (A minor for epic feel)
    const bassFreqs = [55, 82.41]; // A1, E2
    bassFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.25 - i * 0.08, now);
      
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      musicNodesRef.current.push(osc);
    });

    // Warm synth pad - A minor 7 chord
    const padFreqs = [110, 130.81, 164.81, 196]; // A2, C3, E3, G3
    padFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      // Slow pulsing
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.1 + i * 0.03, now);
      lfoGain.gain.setValueAtTime(1.5, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      musicNodesRef.current.push(lfo);
      
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 - i * 0.02, now);
      
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      musicNodesRef.current.push(osc);
    });

    // Melodic synth arpeggio - 80s space adventure style
    // A minor pentatonic: A, C, D, E, G
    const arpeggioNotes = [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63];
    const noteDuration = 0.25;
    const patternDuration = arpeggioNotes.length * noteDuration;
    
    arpeggioNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      
      // Low-pass filter for smooth synth sound
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2000, now);
      filter.Q.setValueAtTime(2, now);
      
      const gain = ctx.createGain();
      const noteStart = now + i * noteDuration;
      
      gain.gain.setValueAtTime(0, now);
      
      // Schedule repeating pattern
      for (let repeat = 0; repeat < 150; repeat++) {
        const t = noteStart + repeat * patternDuration;
        if (t > now + 300) break;
        
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.04, t + 0.02);
        gain.gain.setValueAtTime(0.035, t + noteDuration * 0.5);
        gain.gain.exponentialRampToValueAtTime(0.01, t + noteDuration * 0.95);
      }
      
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      musicNodesRef.current.push(osc);
    });

    // High octave counter-melody for sparkle
    const highNotes = [659.25, 783.99]; // E5, G5
    highNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      // Gentle tremolo
      const tremolo = ctx.createOscillator();
      const tremoloGain = ctx.createGain();
      tremolo.frequency.setValueAtTime(0.4 + i * 0.15, now);
      tremoloGain.gain.setValueAtTime(0.02, now);
      
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.025, now);
      tremolo.connect(tremoloGain);
      tremoloGain.connect(oscGain.gain);
      
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      
      osc.start(now);
      tremolo.start(now);
      musicNodesRef.current.push(osc, tremolo);
    });

    isMusicPlayingRef.current = true;
  }, [initAudio]);

  // Stop background music
  const stopMusic = useCallback(() => {
    if (!isMusicPlayingRef.current) return;
    
    const ctx = audioContextRef.current;
    if (ctx && musicGainRef.current) {
      const now = ctx.currentTime;
      musicGainRef.current.gain.linearRampToValueAtTime(0, now + 0.8);
      
      setTimeout(() => {
        musicNodesRef.current.forEach(node => {
          try {
            node.stop();
          } catch (e) {}
        });
        musicNodesRef.current = [];
        musicGainRef.current = null;
        isMusicPlayingRef.current = false;
      }, 900);
    }
  }, []);

  // Laser shoot sound - sci-fi zap
  const playShoot = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(900, now);
    osc.frequency.exponentialRampToValueAtTime(200, now + 0.12);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.12);
  }, [initAudio]);

  // Explosion sound with success/fail variation
  const playExplosion = useCallback((success: boolean) => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Noise burst
    const bufferSize = ctx.sampleRate * 0.25;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = success ? "highpass" : "lowpass";
    filter.frequency.setValueAtTime(success ? 600 : 400, now);
    filter.frequency.exponentialRampToValueAtTime(success ? 2500 : 100, now + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(success ? 0.15 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + 0.25);

    // Add tonal component for success
    if (success) {
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      
      chime.type = "sine";
      chime.frequency.setValueAtTime(659.25, now); // E5
      chime.frequency.exponentialRampToValueAtTime(1318.5, now + 0.15); // E6
      
      chimeGain.gain.setValueAtTime(0.1, now);
      chimeGain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      
      chime.start(now);
      chime.stop(now + 0.2);
    }
  }, [initAudio]);

  // Level up fanfare
  const playLevelUp = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Triumphant arpeggio
    const notes = [440, 554.37, 659.25, 880]; // A4, C#5, E5, A5
    
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      const startTime = now + i * 0.1;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.15, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.35);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + 0.35);
    });
  }, [initAudio]);

  // Game over - soft, warm arpeggio (C major, lower octave with mellow filter)
  const playGameOver = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Shared lowpass for warmth + master gain for gentle level
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 2200;
    lowpass.Q.value = 0.4;

    const master = ctx.createGain();
    master.gain.value = 0.9;

    lowpass.connect(master);
    master.connect(ctx.destination);

    const notes = [261.63, 329.63, 392.0, 523.25]; // C4, E4, G4, C5

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      sub.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      sub.frequency.setValueAtTime(freq / 2, now); // gentle sub for warmth

      const startTime = now + i * 0.18;
      const peak = i === notes.length - 1 ? 0.13 : 0.1;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.12); // soft attack
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.9);

      osc.connect(gain);
      sub.connect(gain);
      gain.connect(lowpass);

      osc.start(startTime);
      sub.start(startTime);
      osc.stop(startTime + 0.95);
      sub.stop(startTime + 0.95);
    });
  }, [initAudio]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopMusic();
    };
  }, [stopMusic]);

  return {
    startMusic,
    stopMusic,
    playShoot,
    playExplosion,
    playLevelUp,
    playGameOver,
  };
};
