import { useState, useEffect, useCallback, useRef } from "react";
import { motion, useInView } from "framer-motion";

// Characters from various scripts for scramble effect
const SCRAMBLE_CHARS = [
  // Cyrillic
  "А", "Б", "В", "Г", "Д", "Ж", "З", "И", "К", "Л", "М", "Н", "О", "П", "Р", "С", "У", "Ф", "Х", "Ц", "Ч", "Ш", "Щ", "Ы", "Э", "Ю", "Я",
  // Greek
  "Α", "Β", "Γ", "Δ", "Ε", "Ζ", "Η", "Θ", "Ι", "Κ", "Λ", "Μ", "Ν", "Ξ", "Ο", "Π", "Ρ", "Σ", "Τ", "Υ", "Φ", "Χ", "Ψ", "Ω",
  // Japanese Katakana
  "ア", "イ", "ウ", "エ", "オ", "カ", "キ", "ク", "ケ", "コ", "サ", "シ", "ス", "セ", "ソ", "タ", "チ", "ツ", "テ", "ト",
  // Chinese
  "中", "国", "文", "字", "语", "言", "学", "习", "知", "识", "天", "地", "人", "山", "水", "火", "木", "金", "土", "日",
  // Georgian
  "ა", "ბ", "გ", "დ", "ე", "ვ", "ზ", "თ", "ი", "კ",
  // Armenian
  "Ա", "Բ", "Գ", "Դ", "Զ", "Է", "Ը", "Թ", "Ժ",
  // Latin extended
  "Æ", "Ø", "Å", "Ð", "Þ", "Ü", "Ö", "Ä", "Ñ", "Ç",
];

interface ScrambleTextProps {
  text: string;
  className?: string;
  duration?: number;
  letterDelay?: number;
  triggerOnView?: boolean;
}

const ScrambleText = ({
  text,
  className = "",
  duration = 2500,
  letterDelay = 300,
  triggerOnView = false,
}: ScrambleTextProps) => {
  const [displayedChars, setDisplayedChars] = useState<string[]>([]);
  const [settledIndices, setSettledIndices] = useState<Set<number>>(new Set());
  const [visibleIndices, setVisibleIndices] = useState<Set<number>>(new Set());
  const [hasStarted, setHasStarted] = useState(!triggerOnView);
  const intervalRefs = useRef<Map<number, ReturnType<typeof setInterval>>>(new Map());
  const isSettlingRef = useRef<Set<number>>(new Set());
  const containerRef = useRef<HTMLSpanElement>(null);
  const isInView = useInView(containerRef, { once: true, margin: "-50px" });

  const getRandomChar = useCallback(() => {
    return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
  }, []);

  // Trigger start when in view
  useEffect(() => {
    if (triggerOnView && isInView && !hasStarted) {
      setHasStarted(true);
    }
  }, [triggerOnView, isInView, hasStarted]);

  useEffect(() => {
    if (!hasStarted) {
      // Show nothing until triggered
      setDisplayedChars(text.split("").map(() => ""));
      return;
    }

    // Initialize with random characters (preserve spaces)
    const initialChars = text.split("").map((ch) => ch === " " ? " " : getRandomChar());
    setDisplayedChars(initialChars);
    setSettledIndices(new Set());
    setVisibleIndices(new Set());
    isSettlingRef.current = new Set();
    
    // Clear any existing intervals
    intervalRefs.current.forEach(interval => clearInterval(interval));
    intervalRefs.current.clear();

    // Slowed by 20%: 80ms → 96ms stagger
    const stagger = 96;

    // Staggered appearance of each letter
    text.split("").forEach((_, index) => {
      setTimeout(() => {
        setVisibleIndices(prev => new Set(prev).add(index));
      }, index * stagger);
    });

    // For each character, create a slow cycling animation
    text.split("").forEach((ch, index) => {
      if (ch === " ") return; // Don't cycle spaces
      const startDelay = index * stagger + 120;
      
      setTimeout(() => {
        const baseInterval = 180 + Math.random() * 120; // slowed 20%
        
        const interval = setInterval(() => {
          if (!isSettlingRef.current.has(index)) {
            setDisplayedChars(prev => {
              const newChars = [...prev];
              newChars[index] = getRandomChar();
              return newChars;
            });
          }
        }, baseInterval);
        
        intervalRefs.current.set(index, interval);
      }, startDelay);
    });

    // Schedule each letter to settle one by one (slowed 20%: +720 instead of +600)
    text.split("").forEach((char, index) => {
      const settleTime = letterDelay * 1.2 * index + 720;
      
      setTimeout(() => {
        isSettlingRef.current.add(index);
        
        const interval = intervalRefs.current.get(index);
        if (interval) {
          clearInterval(interval);
          intervalRefs.current.delete(index);
        }
        
        if (char === " ") {
          setSettledIndices(prev => new Set(prev).add(index));
          return;
        }

        // Smooth transition with a few more random chars
        const transitionDuration = 420; // slowed 20% from 350
        const steps = 6;
        const stepDuration = transitionDuration / steps;
        
        let step = 0;
        const transitionInterval = setInterval(() => {
          step++;
          
          if (step < steps - 1) {
            setDisplayedChars(prev => {
              const newChars = [...prev];
              newChars[index] = getRandomChar();
              return newChars;
            });
          } else if (step === steps - 1) {
            setDisplayedChars(prev => {
              const newChars = [...prev];
              newChars[index] = char;
              return newChars;
            });
          } else {
            setSettledIndices(prev => new Set(prev).add(index));
            clearInterval(transitionInterval);
          }
        }, stepDuration);
      }, settleTime);
    });

    // Final cleanup
    const totalTime = letterDelay * 1.2 * text.length + 1200;
    const finalTimeout = setTimeout(() => {
      intervalRefs.current.forEach(interval => clearInterval(interval));
      intervalRefs.current.clear();
      setDisplayedChars(text.split(""));
      setSettledIndices(new Set(text.split("").map((_, i) => i)));
    }, totalTime);

    return () => {
      intervalRefs.current.forEach(interval => clearInterval(interval));
      intervalRefs.current.clear();
      clearTimeout(finalTimeout);
    };
  }, [text, letterDelay, getRandomChar, hasStarted]);

  // Split characters into words for no-break rendering
  const words: { char: string; globalIndex: number }[][] = [];
  let currentWord: { char: string; globalIndex: number }[] = [];
  
  displayedChars.forEach((char, index) => {
    if (text[index] === " ") {
      if (currentWord.length > 0) {
        words.push(currentWord);
        currentWord = [];
      }
      // Push space as its own "word"
      words.push([{ char: " ", globalIndex: index }]);
    } else {
      currentWord.push({ char, globalIndex: index });
    }
  });
  if (currentWord.length > 0) words.push(currentWord);

  return (
    <span className={`${className}`} ref={containerRef} style={{ display: "inline" }}>
      {words.map((word, wIdx) => {
        const isSpace = word.length === 1 && text[word[0].globalIndex] === " ";
        if (isSpace) {
          return <span key={`s-${wIdx}`}>{" "}</span>;
        }
        return (
          <span key={`w-${wIdx}`} style={{ whiteSpace: "nowrap", display: "inline" }}>
            {word.map(({ char, globalIndex }) => {
              const isVisible = visibleIndices.has(globalIndex);
              const isSettled = settledIndices.has(globalIndex);
              const finalChar = text[globalIndex];
              return (
                <span
                  key={globalIndex}
                  style={{
                    display: "inline-block",
                    width: "auto",
                    position: "relative",
                  }}
                >
                  {/* Invisible final char reserves exact space */}
                  <span style={{ visibility: "hidden" }}>{finalChar}</span>
                  {/* Animated char overlaid */}
                  <span
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      width: "100%",
                      textAlign: "center",
                      opacity: isVisible ? (isSettled ? 1 : 0.7) : 0,
                      filter: isVisible ? (isSettled ? "blur(0px)" : "blur(1px)") : "blur(4px)",
                      transition: "opacity 0.5s ease-out, filter 0.5s ease-out",
                    }}
                  >
                    {char}
                  </span>
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
};

export default ScrambleText;
