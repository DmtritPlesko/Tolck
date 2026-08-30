import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Layers,
  Gamepad2,
  Loader2,
  ArrowLeft,
  X,
  Rocket,
  Plane,
  Grid3x3,
  Puzzle,
  Search,
  Link2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  loadReviewWords,
  REVIEW_SESSION_SIZE,
  type ReviewWord,
} from "@/services/reviewWordsService";
import { BlasterGame } from "@/components/courses/BlasterGame";
import { PlaneGame } from "@/components/courses/PlaneGame";
import { TicTacToeGame } from "@/components/courses/TicTacToeGame";
import { PuzzleGame } from "@/components/courses/PuzzleGame";
import { SoupGame } from "@/components/courses/SoupGame";
import { MatchPairsGame } from "@/components/courses/MatchPairsGame";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type GameKey =
  | "blaster"
  | "plane"
  | "tictactoe"
  | "puzzle"
  | "soup"
  | "match_pairs";

interface GameMeta {
  key: GameKey;
  label: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
  minWords: number;
  gradient: string;
}

const GAMES: GameMeta[] = [
  {
    key: "match_pairs",
    label: "Пары",
    description: "Соедини слово и перевод",
    Icon: Link2,
    minWords: 4,
    gradient: "from-emerald-400 to-teal-500",
  },
  {
    key: "blaster",
    label: "Бластер",
    description: "Стреляй по правильным словам",
    Icon: Rocket,
    minWords: 4,
    gradient: "from-orange-400 to-red-500",
  },
  {
    key: "plane",
    label: "Самолёт",
    description: "Лови слова в полёте",
    Icon: Plane,
    minWords: 3,
    gradient: "from-sky-400 to-blue-500",
  },
  {
    key: "tictactoe",
    label: "Крестики-нолики",
    description: "Классика со словами",
    Icon: Grid3x3,
    minWords: 9,
    gradient: "from-violet-400 to-purple-500",
  },
  {
    key: "puzzle",
    label: "Пазл",
    description: "Собери картинку из слов",
    Icon: Puzzle,
    minWords: 4,
    gradient: "from-pink-400 to-rose-500",
  },
  {
    key: "soup",
    label: "Суп слов",
    description: "Найди слова в сетке",
    Icon: Search,
    minWords: 3,
    gradient: "from-yellow-400 to-amber-500",
  },
];

type Step = "mode" | "game" | "playing";

export const ReviewChoiceDialog = ({ open, onOpenChange }: Props) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("mode");
  const [loadingWords, setLoadingWords] = useState(false);
  const [words, setWords] = useState<ReviewWord[]>([]);
  const [activeGame, setActiveGame] = useState<GameKey | null>(null);

  const reset = () => {
    setStep("mode");
    setActiveGame(null);
    setWords([]);
  };

  const handleOpenChange = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const goCards = () => {
    onOpenChange(false);
    reset();
    navigate("/review");
  };

  const goGamePicker = async () => {
    if (!user) {
      toast({ title: "Нужно войти", variant: "destructive" });
      return;
    }
    setLoadingWords(true);
    try {
      const w = await loadReviewWords(user.id, REVIEW_SESSION_SIZE);
      setWords(w);
      setStep("game");
    } catch (e) {
      console.error(e);
      toast({
        title: "Не удалось загрузить слова",
        variant: "destructive",
      });
    } finally {
      setLoadingWords(false);
    }
  };

  const pickGame = (g: GameMeta) => {
    if (words.length < g.minWords) {
      toast({
        title: "Мало слов для этой игры",
        description: `Нужно минимум ${g.minWords}. Сейчас доступно: ${words.length}`,
        variant: "destructive",
      });
      return;
    }
    setActiveGame(g.key);
    setStep("playing");
  };

  const closeGame = () => {
    setActiveGame(null);
    setStep("game");
  };

  const gameWords = words.map((w) => ({
    id: w.id,
    word: w.word,
    translation: w.translation,
    transcription: w.transcription,
  }));

  const commonGameProps = {
    courseId: "review-session",
    courseTitle: "Повторение слов",
    words: gameWords,
    onClose: () => {
      closeGame();
      onOpenChange(false);
      reset();
    },
  };

  const renderActiveGame = () => {
    if (!activeGame) return null;
    const trigger = (openFn: () => void) => (
      <AutoOpen open={openFn} />
    );
    switch (activeGame) {
      case "blaster":
        return <BlasterGame {...commonGameProps} renderTrigger={trigger} />;
      case "plane":
        return <PlaneGame {...commonGameProps} renderTrigger={trigger} />;
      case "tictactoe":
        return <TicTacToeGame {...commonGameProps} renderTrigger={trigger} />;
      case "puzzle":
        return <PuzzleGame {...commonGameProps} renderTrigger={trigger} />;
      case "soup":
        return <SoupGame {...commonGameProps} renderTrigger={trigger} />;
      case "match_pairs":
        return <MatchPairsGame {...commonGameProps} renderTrigger={trigger} />;
    }
  };

  // Playing state: render the game outside the dialog (full-screen overlay).
  if (open && step === "playing" && activeGame) {
    return <>{renderActiveGame()}</>;
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === "game" && (
              <button
                onClick={() => setStep("mode")}
                className="rounded-full p-1 hover:bg-muted transition-colors"
                aria-label="Назад"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            {step === "mode" ? "Как повторим?" : "Выберите игру"}
          </DialogTitle>
          <DialogDescription>
            {step === "mode"
              ? "Выберите формат повторения сохранённых слов"
              : `Играем со словами из «Повторить слова» · доступно: ${words.length}`}
          </DialogDescription>
        </DialogHeader>

        {step === "mode" ? (
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={goCards}
              className="group flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-card p-5 text-center transition-all hover:border-primary hover:shadow-lg hover:-translate-y-0.5"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                <Layers className="w-7 h-7 text-primary-foreground" />
              </div>
              <div>
                <div className="font-bold text-foreground">Карточки</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  Свайп-повторение
                </div>
              </div>
            </button>

            <button
              onClick={goGamePicker}
              disabled={loadingWords}
              className="group flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-card p-5 text-center transition-all hover:border-secondary hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-wait"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-secondary to-orange-500 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                {loadingWords ? (
                  <Loader2 className="w-7 h-7 text-secondary-foreground animate-spin" />
                ) : (
                  <Gamepad2 className="w-7 h-7 text-secondary-foreground" />
                )}
              </div>
              <div>
                <div className="font-bold text-foreground">Игра</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  Мини-игры со словами
                </div>
              </div>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 max-h-[60vh] overflow-y-auto -mx-2 px-2">
            {GAMES.map((g) => {
              const disabled = words.length < g.minWords;
              return (
                <button
                  key={g.key}
                  onClick={() => pickGame(g)}
                  disabled={disabled}
                  className="group relative flex flex-col items-center gap-2 rounded-2xl border-2 border-border bg-card p-3 text-center transition-all hover:border-primary hover:shadow-md hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:cursor-not-allowed"
                >
                  <div
                    className={`w-12 h-12 rounded-xl bg-gradient-to-br ${g.gradient} flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform`}
                  >
                    <g.Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="min-h-[2.5rem]">
                    <div className="text-sm font-bold text-foreground leading-tight">
                      {g.label}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 leading-tight">
                      {g.description}
                    </div>
                  </div>
                  {disabled && (
                    <span className="absolute top-1.5 right-1.5 text-[9px] font-semibold bg-muted text-muted-foreground rounded-full px-1.5 py-0.5">
                      ≥{g.minWords}
                    </span>
                  )}
                </button>
              );
            })}
            {words.length === 0 && (
              <div className="col-span-full text-center text-sm text-muted-foreground py-6">
                Пока нет слов для повторения
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

// Triggers the parent game's open() once on mount.
const AutoOpen = ({ open }: { open: () => void }) => {
  useEffect(() => {
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};
