import { motion } from "framer-motion";

interface HomkaProps {
  emotion?: "happy" | "thinking" | "cheering" | "encouraging";
  size?: "sm" | "md" | "lg" | "xl";
  message?: string;
  className?: string;
}

const sizeMap = {
  sm: "w-20 h-20",
  md: "w-32 h-32",
  lg: "w-48 h-48",
  xl: "w-64 h-64",
};

const emotionAnimations = {
  happy: {
    animate: { y: [0, -10, 0] },
    transition: { duration: 0.5, repeat: Infinity, repeatDelay: 2 },
  },
  thinking: {
    animate: { rotate: [-3, 3, -3] },
    transition: { duration: 2, repeat: Infinity },
  },
  cheering: {
    animate: { scale: [1, 1.1, 1], rotate: [-5, 5, -5, 0] },
    transition: { duration: 0.5, repeat: Infinity, repeatDelay: 1 },
  },
  encouraging: {
    animate: { y: [0, -5, 0] },
    transition: { duration: 1, repeat: Infinity },
  },
};

export const Homka = ({ emotion = "happy", size = "lg", message, className = "" }: HomkaProps) => {
  const animation = emotionAnimations[emotion];

  return (
    <div className={`relative flex flex-col items-center ${className}`}>
      {/* Speech bubble */}
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute -top-16 left-1/2 -translate-x-1/2 bg-card rounded-2xl px-4 py-2 shadow-kid max-w-[200px] z-10"
        >
          <p className="text-sm font-semibold text-center text-foreground">{message}</p>
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-card rotate-45 rounded-sm" />
        </motion.div>
      )}

      {/* Hamster SVG */}
      <motion.div
        className={`${sizeMap[size]} relative`}
        animate={animation.animate}
        transition={animation.transition}
      >
        <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-lg">
          {/* Body */}
          <ellipse cx="100" cy="130" rx="60" ry="50" fill="#F5D0A9" />
          
          {/* Belly */}
          <ellipse cx="100" cy="140" rx="40" ry="35" fill="#FFF5E6" />
          
          {/* Head */}
          <circle cx="100" cy="80" r="55" fill="#F5D0A9" />
          
          {/* Ears */}
          <ellipse cx="55" cy="45" rx="18" ry="22" fill="#F5D0A9" />
          <ellipse cx="55" cy="45" rx="10" ry="14" fill="#FFB6C1" />
          <ellipse cx="145" cy="45" rx="18" ry="22" fill="#F5D0A9" />
          <ellipse cx="145" cy="45" rx="10" ry="14" fill="#FFB6C1" />
          
          {/* Cheeks (puffy!) */}
          <circle cx="55" cy="95" r="20" fill="#FFB6C1" opacity="0.6" />
          <circle cx="145" cy="95" r="20" fill="#FFB6C1" opacity="0.6" />
          
          {/* Eyes */}
          <g className="eyes">
            {emotion === "happy" || emotion === "cheering" ? (
              <>
                {/* Happy eyes (curved lines) */}
                <path d="M75 75 Q85 65 95 75" stroke="#4A3728" strokeWidth="4" fill="none" strokeLinecap="round" />
                <path d="M105 75 Q115 65 125 75" stroke="#4A3728" strokeWidth="4" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                {/* Normal eyes */}
                <circle cx="80" cy="75" r="10" fill="#4A3728" />
                <circle cx="120" cy="75" r="10" fill="#4A3728" />
                <circle cx="83" cy="72" r="3" fill="white" />
                <circle cx="123" cy="72" r="3" fill="white" />
              </>
            )}
          </g>
          
          {/* Nose */}
          <ellipse cx="100" cy="95" rx="8" ry="6" fill="#FF9999" />
          
          {/* Mouth */}
          {emotion === "happy" || emotion === "cheering" ? (
            <path d="M90 105 Q100 115 110 105" stroke="#4A3728" strokeWidth="3" fill="none" strokeLinecap="round" />
          ) : emotion === "thinking" ? (
            <circle cx="108" cy="108" r="4" fill="#4A3728" />
          ) : (
            <path d="M92 108 Q100 112 108 108" stroke="#4A3728" strokeWidth="3" fill="none" strokeLinecap="round" />
          )}
          
          {/* Whiskers */}
          <g stroke="#4A3728" strokeWidth="1.5" opacity="0.5">
            <line x1="45" y1="90" x2="20" y2="85" />
            <line x1="45" y1="95" x2="18" y2="95" />
            <line x1="45" y1="100" x2="20" y2="105" />
            <line x1="155" y1="90" x2="180" y2="85" />
            <line x1="155" y1="95" x2="182" y2="95" />
            <line x1="155" y1="100" x2="180" y2="105" />
          </g>
          
          {/* Paws */}
          <ellipse cx="60" cy="170" rx="15" ry="10" fill="#F5D0A9" />
          <ellipse cx="140" cy="170" rx="15" ry="10" fill="#F5D0A9" />
          
          {/* Arms (if cheering) */}
          {emotion === "cheering" && (
            <>
              <ellipse cx="45" cy="120" rx="12" ry="8" fill="#F5D0A9" transform="rotate(-30 45 120)" />
              <ellipse cx="155" cy="120" rx="12" ry="8" fill="#F5D0A9" transform="rotate(30 155 120)" />
            </>
          )}
        </svg>

        {/* Sparkles for cheering */}
        {emotion === "cheering" && (
          <>
            <motion.span
              className="absolute top-0 left-0 text-2xl"
              animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }}
              transition={{ duration: 1, repeat: Infinity, delay: 0 }}
            >
              ✨
            </motion.span>
            <motion.span
              className="absolute top-2 right-0 text-xl"
              animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }}
              transition={{ duration: 1, repeat: Infinity, delay: 0.3 }}
            >
              ⭐
            </motion.span>
            <motion.span
              className="absolute bottom-10 right-2 text-lg"
              animate={{ scale: [0, 1, 0], opacity: [0, 1, 0] }}
              transition={{ duration: 1, repeat: Infinity, delay: 0.6 }}
            >
              🎉
            </motion.span>
          </>
        )}
      </motion.div>
    </div>
  );
};

export default Homka;
