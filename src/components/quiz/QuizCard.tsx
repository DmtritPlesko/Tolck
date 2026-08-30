import { motion } from "framer-motion";
import { Check, X, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTTS } from "@/hooks/useTTS";
import { TTSUnavailableDialog } from "@/components/courses/TTSUnavailableDialog";

interface QuizCardProps {
  word: string;
  transcription?: string;
  options: string[];
  selectedAnswer: string | null;
  correctAnswer: string;
  isAnswered: boolean;
  onSelect: (answer: string) => void;
  targetLanguage?: string;
}

export const QuizCard = ({
  word,
  transcription,
  options,
  selectedAnswer,
  correctAnswer,
  isAnswered,
  onSelect,
  targetLanguage = "unknown",
}: QuizCardProps) => {
  const { speak, showUnavailable, setShowUnavailable } = useTTS();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="w-full max-w-lg mx-auto"
    >
      {/* Word Card */}
      <motion.div
        className="card-kid p-8 mb-6 text-center bg-gradient-to-br from-primary/10 to-secondary/10"
        initial={{ y: -20 }}
        animate={{ y: 0 }}
      >
        <div className="flex items-center justify-center gap-3">
          <motion.h2
            className="text-4xl md:text-5xl font-bold text-foreground"
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            {word}
          </motion.h2>
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => speak(word, targetLanguage)}
            className="p-2 rounded-full bg-primary/20 hover:bg-primary/30 text-primary transition-colors"
            title="Озвучить слово"
          >
            <Volume2 className="w-6 h-6" />
          </motion.button>
        </div>
        {transcription && (
          <p className="text-lg text-muted-foreground mt-2">[{transcription}]</p>
        )}
      </motion.div>

      {/* Options */}
      <div className="grid grid-cols-1 gap-3">
        {options.map((option, index) => {
          const isSelected = selectedAnswer === option;
          const isCorrect = option === correctAnswer;
          const showResult = isAnswered;

          let bgClass = "bg-card hover:bg-primary/10 border-2 border-muted";
          let iconComponent = null;

          if (showResult) {
            if (isCorrect) {
              bgClass = "bg-green-500/20 border-2 border-green-500";
              iconComponent = (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute right-4 top-1/2 -translate-y-1/2"
                >
                  <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                    <Check className="w-5 h-5 text-white" />
                  </div>
                </motion.div>
              );
            } else if (isSelected && !isCorrect) {
              bgClass = "bg-red-500/20 border-2 border-red-500";
              iconComponent = (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute right-4 top-1/2 -translate-y-1/2"
                >
                  <div className="w-8 h-8 bg-red-500 rounded-full flex items-center justify-center">
                    <X className="w-5 h-5 text-white" />
                  </div>
                </motion.div>
              );
            }
          }

          return (
            <motion.button
              key={option}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              whileHover={!isAnswered ? { scale: 1.02, x: 5 } : {}}
              whileTap={!isAnswered ? { scale: 0.98 } : {}}
              onClick={() => !isAnswered && onSelect(option)}
              disabled={isAnswered}
              className={cn(
                "relative p-4 rounded-2xl text-left font-semibold text-lg transition-all",
                bgClass,
                !isAnswered && "cursor-pointer",
                isAnswered && "cursor-default"
              )}
            >
              <span className="inline-flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
                  {String.fromCharCode(65 + index)}
                </span>
                {option}
              </span>
              {iconComponent}
            </motion.button>
          );
        })}
      </div>
      <TTSUnavailableDialog open={showUnavailable} onOpenChange={setShowUnavailable} />
    </motion.div>
  );
};
