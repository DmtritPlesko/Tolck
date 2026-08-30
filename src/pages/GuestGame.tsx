import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2, X, Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { BlasterGame } from "@/components/courses/BlasterGame";
import { MatchPairsGame } from "@/components/courses/MatchPairsGame";
import { PlaneGame } from "@/components/courses/PlaneGame";
import { TicTacToeGame } from "@/components/courses/TicTacToeGame";
import { PuzzleGame } from "@/components/courses/PuzzleGame";
import { SoupGame } from "@/components/courses/SoupGame";
import { FroggyGameLauncher } from "@/components/courses/FroggyGame";
import { TeacherGamePlayer } from "@/components/courses/games/TeacherGamePlayer";

interface GameInfo {
  id: string;
  lesson_id: string;
  game_type: string;
  lesson_title: string;
  module_id: string | null;
  module_title: string | null;
}

interface Word {
  id: string;
  word: string;
  translation: string;
  transcription?: string | null;
}

export default function GuestGame() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [gameInfo, setGameInfo] = useState<GameInfo | null>(null);
  const [words, setWords] = useState<Word[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) loadGame();
  }, [token]);

  const [teacherGame, setTeacherGame] = useState<any>(null);

  const loadGame = async () => {
    setIsLoading(true);
    try {
      // Try teacher_games first
      const { data: tgData } = await supabase.rpc("get_public_teacher_game", { _token: token });
      if (tgData && tgData.length > 0) {
        setTeacherGame(tgData[0]);
        return;
      }
      const { data, error: rpcError } = await supabase.rpc("get_public_game", { _token: token });
      if (rpcError) throw rpcError;
      if (!data || data.length === 0) {
        setError("Игра не найдена или ссылка недействительна");
        return;
      }
      const game = data[0] as GameInfo;
      setGameInfo(game);

      const { data: linkRows } = await supabase
        .from("lesson_words")
        .select("word_id")
        .eq("lesson_id", game.lesson_id);
      const linkedIds = (linkRows || []).map((r) => r.word_id);
      let wordsData: Word[] = [];
      if (linkedIds.length > 0) {
        const { data } = await supabase
          .from("words")
          .select("id, word, translation, transcription")
          .in("id", linkedIds);
        wordsData = data || [];
      }

      setWords(wordsData);
    } catch (err) {
      console.error("Error loading game:", err);
      setError("Ошибка загрузки игры");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-primary/5">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Загрузка игры...</p>
        </div>
      </div>
    );
  }

  if (teacherGame) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-primary/5">
        <TeacherGamePlayer game={teacherGame} onClose={() => navigate("/")} guestToken={token} />
      </div>
    );
  }


  const minWords =
    gameInfo?.game_type === "tictactoe" ? 9 : gameInfo?.game_type === "soup" || gameInfo?.game_type === "plane" ? 3 : 4;

  if (error || !gameInfo || words.length < minWords) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-primary/5 p-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-6">
            <X className="w-10 h-10 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold mb-2">{error || "Недостаточно слов для игры"}</h1>
          <p className="text-muted-foreground mb-6">
            {error ? "Возможно, ссылка устарела" : `Нужно минимум ${minWords} слов`}
          </p>
          <Button onClick={() => navigate("/")}>На главную</Button>
        </div>
      </div>
    );
  }

  const handleClose = () => navigate("/");
  const courseId = gameInfo.module_id || gameInfo.lesson_id;
  const courseTitle = gameInfo.lesson_title;

  // renderTrigger returns null — игра сразу автоматически открывается через внутренний state.
  // Чтобы автоматически открыть диалог, используем эффект внутри компонента-обёртки.
  const commonProps = { courseId, courseTitle, words, onClose: handleClose };

  switch (gameInfo.game_type) {
    case "blaster":
      return <AutoOpenWrapper><BlasterGame {...commonProps} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;
    case "match_pairs":
      return <AutoOpenWrapper><MatchPairsGame {...commonProps} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;
    case "plane":
      return <AutoOpenWrapper><PlaneGame {...commonProps} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;
    case "tictactoe":
      return <AutoOpenWrapper><TicTacToeGame {...commonProps} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;
    case "puzzle":
      return <AutoOpenWrapper><PuzzleGame {...commonProps} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;
    case "froggy":
      return <AutoOpenWrapper><FroggyGameLauncher courseId={courseId} courseTitle={courseTitle} words={words} lessonId={gameInfo.lesson_id} moduleId={gameInfo.module_id} onClose={handleClose} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;
    case "soup":
      return <AutoOpenWrapper><SoupGame {...commonProps} guestToken={token} renderTrigger={(open) => <AutoOpen open={open} />} /></AutoOpenWrapper>;

    default:
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Gamepad2 className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <p>Неизвестный тип игры</p>
            <Button onClick={handleClose} className="mt-4">На главную</Button>
          </div>
        </div>
      );
  }
}

// Background screen behind the auto-opened game dialog
const AutoOpenWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-gradient-to-br from-background to-primary/5">
    {children}
  </div>
);

// Triggers the parent game's open() once on mount.
const AutoOpen = ({ open }: { open: () => void }) => {
  useEffect(() => {
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};
