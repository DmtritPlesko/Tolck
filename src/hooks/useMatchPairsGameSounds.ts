import { useRef, useCallback, useEffect } from "react";

// Melodic sounds for the Match Pairs puzzle game - playful and mysterious theme
export const useMatchPairsGameSounds = () => {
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

  // Start whimsical, puzzle-like background music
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

    // Gentle celesta-like pad (E minor 7 for mysterious puzzle feel)
    // E3, G3, B3, D4
    const padFreqs = [164.81, 196, 246.94, 293.66];
    
    padFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      // Very slow vibrato for warmth
      const vibrato = ctx.createOscillator();
      const vibratoGain = ctx.createGain();
      vibrato.frequency.setValueAtTime(0.08 + i * 0.02, now);
      vibratoGain.gain.setValueAtTime(0.8, now);
      vibrato.connect(vibratoGain);
      vibratoGain.connect(osc.frequency);
      vibrato.start(now);
      musicNodesRef.current.push(vibrato);
      
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2 - i * 0.03, now);
      
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      musicNodesRef.current.push(osc);
    });

    // Playful melodic arpeggio pattern - music box style
    const arpeggioNotes = [329.63, 392, 493.88, 587.33, 493.88, 392]; // E4, G4, B4, D5, B4, G4
    const noteDuration = 0.6;
    const patternDuration = arpeggioNotes.length * noteDuration;
    
    // Create a repeating arpeggio using multiple oscillators with delays
    const createArpeggioLayer = (startDelay: number) => {
      arpeggioNotes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        
        const gain = ctx.createGain();
        const noteStart = now + startDelay + i * noteDuration;
        
        // Gentle attack/release for each note
        gain.gain.setValueAtTime(0, now);
        
        // Schedule repeating pattern
        for (let repeat = 0; repeat < 100; repeat++) {
          const t = noteStart + repeat * patternDuration;
          if (t > now + 300) break; // 5 minutes max
          
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(0.08, t + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.01, t + noteDuration * 0.9);
        }
        
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        musicNodesRef.current.push(osc);
      });
    };

    createArpeggioLayer(0);

    // High sparkle notes for magical feel
    const sparkleFreqs = [987.77, 1174.66]; // B5, D6
    sparkleFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      // Gentle tremolo
      const tremolo = ctx.createOscillator();
      const tremoloGain = ctx.createGain();
      tremolo.frequency.setValueAtTime(0.3 + i * 0.2, now);
      tremoloGain.gain.setValueAtTime(0.015, now);
      
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.02, now);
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

  // Card flip sound - soft click with chime
  const playFlip = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Soft click
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = "sine";
    click.frequency.setValueAtTime(800, now);
    clickGain.gain.setValueAtTime(0.1, now);
    clickGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    click.connect(clickGain);
    clickGain.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.08);

    // Gentle chime
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = "sine";
    chime.frequency.setValueAtTime(1046.5, now + 0.02); // C6
    chimeGain.gain.setValueAtTime(0.06, now + 0.02);
    chimeGain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    chime.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chime.start(now + 0.02);
    chime.stop(now + 0.2);
  }, [initAudio]);

  // Match found - magical success chime
  const playMatch = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    // Ascending magical chime
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      
      const startTime = now + i * 0.08;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.12, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });

    // Add sparkle overtones
    const sparkle = ctx.createOscillator();
    const sparkleGain = ctx.createGain();
    sparkle.type = "sine";
    sparkle.frequency.setValueAtTime(2093, now + 0.25); // C7
    sparkleGain.gain.setValueAtTime(0.05, now + 0.25);
    sparkleGain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    sparkle.connect(sparkleGain);
    sparkleGain.connect(ctx.destination);
    sparkle.start(now + 0.25);
    sparkle.stop(now + 0.5);
  }, [initAudio]);

  // No match - gentle descending tone
  const playNoMatch = useCallback(() => {
    const ctx = initAudio();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = "triangle";
    osc.frequency.setValueAtTime(392, now); // G4
    osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.25); // down to D4
    
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.3);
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
    playFlip,
    playMatch,
    playNoMatch,
  };
};
