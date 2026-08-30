import { useRef, useCallback, useEffect } from "react";

// Specialized sounds for the Cat Pilot plane game
export const usePlaneGameSounds = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const isUnlockedRef = useRef(false);
  
  // Wind sound nodes
  const windNoiseRef = useRef<AudioBufferSourceNode | null>(null);
  const windGainRef = useRef<GainNode | null>(null);
  const isWindPlayingRef = useRef(false);
  
  // Background music nodes
  const musicGainRef = useRef<GainNode | null>(null);
  const musicOscillatorsRef = useRef<OscillatorNode[]>([]);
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

  // Start gentle ambient wind sound
  const startWindSound = useCallback(() => {
    if (isWindPlayingRef.current) return;
    
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Create filtered noise for wind
    const bufferSize = ctx.sampleRate * 4; // 4 seconds of noise
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Pink noise (softer than white noise)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Low-pass filter for soft wind
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.setValueAtTime(600, now);
    
    // Gentle modulation with LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.3, now);
    lfoGain.gain.setValueAtTime(100, now);
    lfo.connect(lfoGain);
    lfoGain.connect(lowpass.frequency);
    lfo.start(now);

    // Master gain for wind
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 1);

    noise.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    windNoiseRef.current = noise;
    windGainRef.current = gain;
    isWindPlayingRef.current = true;
  }, [initAudio]);

  // Stop wind sound
  const stopWindSound = useCallback(() => {
    if (!isWindPlayingRef.current) return;
    
    const ctx = audioContextRef.current;
    if (ctx && windGainRef.current) {
      const now = ctx.currentTime;
      windGainRef.current.gain.linearRampToValueAtTime(0, now + 0.5);
      
      setTimeout(() => {
        try {
          windNoiseRef.current?.stop();
        } catch (e) {}
        windNoiseRef.current = null;
        windGainRef.current = null;
        isWindPlayingRef.current = false;
      }, 600);
    }
  }, []);

  // Start dreamy sunset flight music - warm, peaceful, melodic
  const startMusic = useCallback(() => {
    if (isMusicPlayingRef.current) return;
    
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Master gain
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, now);
    masterGain.gain.linearRampToValueAtTime(0.06, now + 2);
    masterGain.connect(ctx.destination);
    musicGainRef.current = masterGain;

    // Warm sunset pad - F major 7 for dreamy, warm feel
    // F2, A2, C3, E3
    const padFreqs = [87.31, 110, 130.81, 164.81];
    
    padFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      // Very slow vibrato
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      vibrato.frequency.setValueAtTime(0.08 + i * 0.02, now);
      vibratoGain.gain.setValueAtTime(0.8, now);
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);
      vibrato.start(now);
      musicOscillatorsRef.current.push(vibrato);
      
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18 - i * 0.02, now);
      
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      musicOscillatorsRef.current.push(osc);
    });

    // Gentle melodic arpeggio - like floating through clouds
    // F major pentatonic: F, G, A, C, D
    const arpeggioNotes = [349.23, 392, 440, 523.25, 587.33, 523.25, 440, 392];
    const noteDuration = 0.5;
    const patternDuration = arpeggioNotes.length * noteDuration;
    
    arpeggioNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      const gain = ctx.createGain();
      const noteStart = now + i * noteDuration;
      
      gain.gain.setValueAtTime(0, now);
      
      // Schedule repeating pattern
      for (let repeat = 0; repeat < 100; repeat++) {
        const t = noteStart + repeat * patternDuration;
        if (t > now + 300) break;
        
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.06, t + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.01, t + noteDuration * 0.85);
      }
      
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      musicOscillatorsRef.current.push(osc);
    });

    // High sparkle notes for magical sunset feel
    const sparkleFreqs = [698.46, 880]; // F5, A5
    sparkleFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      // Gentle tremolo
      const tremolo = ctx.createOscillator();
      const tremoloGain = ctx.createGain();
      tremolo.frequency.setValueAtTime(0.35 + i * 0.15, now);
      tremoloGain.gain.setValueAtTime(0.015, now);
      
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.025, now);
      tremolo.connect(tremoloGain);
      tremoloGain.connect(oscGain.gain);
      
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      
      osc.start(now);
      tremolo.start(now);
      musicOscillatorsRef.current.push(osc, tremolo);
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
        musicOscillatorsRef.current.forEach(osc => {
          try {
            osc.stop();
          } catch (e) {}
        });
        musicOscillatorsRef.current = [];
        musicGainRef.current = null;
        isMusicPlayingRef.current = false;
      }, 900);
    }
  }, []);

  // Cloud collision sound - soft whoosh/puff
  const playCloudHit = useCallback((isCorrect: boolean) => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Soft noise burst for cloud puff
    const bufferSize = ctx.sampleRate * 0.4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // High-pass filter for airy sound
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(isCorrect ? 1500 : 400, now);
    filter.Q.setValueAtTime(0.5, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isCorrect ? 0.12 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.4);

    // Add tonal element
    if (isCorrect) {
      // Magic chime for correct
      const chime = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chime.type = "sine";
      chime.frequency.setValueAtTime(880, now);
      chime.frequency.exponentialRampToValueAtTime(1320, now + 0.15);
      chimeGain.gain.setValueAtTime(0.1, now);
      chimeGain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      chime.connect(chimeGain);
      chimeGain.connect(ctx.destination);
      chime.start(now);
      chime.stop(now + 0.3);
    } else {
      // Dull thud for wrong
      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = "triangle";
      thud.frequency.setValueAtTime(200, now);
      thud.frequency.exponentialRampToValueAtTime(80, now + 0.2);
      thudGain.gain.setValueAtTime(0.12, now);
      thudGain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      thud.connect(thudGain);
      thudGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.25);
    }
  }, [initAudio]);

  // Start all ambient sounds
  const startAmbient = useCallback(() => {
    startMusic();
    startWindSound();
  }, [startMusic, startWindSound]);

  // Stop all ambient sounds
  const stopAmbient = useCallback(() => {
    stopMusic();
    stopWindSound();
  }, [stopMusic, stopWindSound]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAmbient();
    };
  }, [stopAmbient]);

  return {
    startAmbient,
    stopAmbient,
    startMusic,
    stopMusic,
    startWindSound,
    stopWindSound,
    playCloudHit,
  };
};
