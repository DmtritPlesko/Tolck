import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import tolkLogo from "@/assets/tolk-logo.png.asset.json";


const MESSAGES = [
  "Загружаем платформу…",
  "Подключаемся к серверу…",
  "Почти готово…",
];

const floatingLetters = [
  { text: "Ә", position: "top-[12%] left-[8%]", size: "2rem", floatY: -10, duration: 5 },
  { text: "Һ", position: "top-[22%] right-[10%]", size: "1.7rem", floatY: 10, duration: 6 },
  { text: "Ө", position: "bottom-[28%] left-[6%]", size: "1.5rem", floatY: -8, duration: 7 },
  { text: "Ү", position: "bottom-[18%] right-[8%]", size: "1.4rem", floatY: 12, duration: 5.5 },
];

export const LoadingScreen = () => {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % MESSAGES.length);
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-6 overflow-hidden relative">
      {/* Floating letters */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {floatingLetters.map((item, index) => (
          <motion.div
            key={index}
            animate={{ opacity: [0.15, 0.3, 0.15], y: [0, item.floatY, 0] }}
            transition={{ duration: item.duration, repeat: Infinity }}
            className={`absolute ${item.position} text-white font-bold select-none`}
            style={{ fontSize: item.size }}
          >
            {item.text}
          </motion.div>
        ))}
      </div>

      <div className="relative z-10 flex flex-col items-center gap-6 text-center">
        <motion.img
          src={tolkLogo.url}
          alt="ТОЛКЪ"
          className="w-32 h-32 md:w-40 md:h-40 object-contain drop-shadow-xl"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />

        <motion.h1
          className="text-5xl md:text-6xl font-normal text-white tracking-[0.05em] font-some-time-later"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          ТОЛКЪ
        </motion.h1>

        {/* Animated dots */}
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="w-2.5 h-2.5 rounded-full bg-white/80"
              animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1, 0.8] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.18 }}
            />
          ))}
        </div>

        {/* Cycling messages */}
        <div className="h-6 relative w-full max-w-xs">
          <AnimatePresence mode="wait">
            <motion.p
              key={messageIndex}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35 }}
              className="absolute inset-0 text-white/90 text-sm md:text-base font-medium"
            >
              {MESSAGES[messageIndex]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default LoadingScreen;
