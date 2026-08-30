import { motion, AnimatePresence } from "framer-motion";
import { Lock, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import chestAsset from "@/assets/treasure-chest.png.asset.json";

interface DailyFactModalProps {
  open: boolean;
  targetXp?: number;
  earnedXp?: number;
  onDismiss: () => void;
}

export function DailyFactModal({ open, targetXp = 50, earnedXp = 0, onDismiss }: DailyFactModalProps) {
  const progress = Math.min(100, Math.round((earnedXp / Math.max(1, targetXp)) * 100));

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
          onClick={onDismiss}
        >
          <motion.div
            initial={{ scale: 0.7, opacity: 0, y: 40 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 60 }}
            transition={{ type: "spring", bounce: 0.4 }}
            className="bg-card rounded-3xl shadow-2xl border border-primary/20 max-w-sm w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Chest */}
            <div className="bg-gradient-to-br from-secondary via-secondary to-accent/10 px-6 pt-6 pb-4 text-center">
              <motion.img
                src={chestAsset.url}
                alt="Сундук с фактом дня"
                className="w-32 h-32 mx-auto object-contain drop-shadow-xl"
                animate={{
                  x: [0, -3, 3, -3, 3, 0],
                  y: [0, -2, 0, -2, 0],
                  rotate: [0, -3, 3, -3, 3, 0],
                  scale: [1, 1.02, 1, 1.02, 1],
                }}
                transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 1.52, ease: "linear" }}
              />
              <div className="flex items-center justify-center gap-2 mt-2">
                <Lock className="w-4 h-4 text-foreground/70" />
                <h3 className="text-base font-extrabold text-foreground">Сундук с фактом дня</h3>
              </div>
            </div>

            {/* Call to action */}
            <div className="px-6 py-4 text-center">
              <p className="text-foreground text-sm leading-relaxed font-medium">
                Выполни цель дня, чтобы открыть сундук и узнать новый факт о языке и культуре!
              </p>
              <div className="mt-4 flex items-center gap-2 text-xs font-bold text-muted-foreground">
                <Target className="w-4 h-4 text-primary" />
                <span>{earnedXp}/{targetXp} XP</span>
              </div>
              <div className="h-2 bg-muted rounded-full mt-1.5 overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-amber-400 to-primary rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.6 }}
                />
              </div>
            </div>

            <div className="px-6 pb-6 pt-2">
              <Button
                onClick={onDismiss}
                className="w-full gap-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-base font-bold py-5"
              >
                🎯 За целью!
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
