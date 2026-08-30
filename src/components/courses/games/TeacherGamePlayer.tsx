import { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SoupGame } from "@/components/courses/SoupGame";
import { PlaneGame } from "@/components/courses/PlaneGame";
import { TicTacToeGame } from "@/components/courses/TicTacToeGame";
import { BlasterGame } from "@/components/courses/BlasterGame";
import { MatchPairsGame } from "@/components/courses/MatchPairsGame";
import { PuzzleGame } from "@/components/courses/PuzzleGame";
import { FroggyGameLauncher } from "@/components/courses/FroggyGame";
import type { TeacherGame, TeacherGameItem } from "@/services/teacherGamesService";

interface Props {
  game: TeacherGame;
  onClose: () => void;
  guestToken?: string;
}

const AutoOpen = ({ open }: { open: () => void }) => {
  useEffect(() => {
    open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
};

function itemsToWords(items: TeacherGameItem[]) {
  return items
    .filter((it) => it.original.trim() && it.translation.trim())
    .map((it, i) => ({
      id: `tg-${i}`,
      word: it.original.trim(),
      translation: it.translation.trim(),
    }));
}

function itemsToSoupSentences(items: TeacherGameItem[]) {
  return items
    .filter((it) => it.original.trim() && it.translation.trim())
    .map((it) => ({
      original: it.translation.trim(), // original = на родном
      words: it.original.trim().split(/\s+/).filter(Boolean), // на изучаемом
    }));
}

export function TeacherGamePlayer({ game, onClose, guestToken }: Props) {
  const words = itemsToWords(game.content.items || []);
  const commonProps = {
    courseId: game.module_id || game.id,
    courseTitle: game.title,
    words,
    onClose,
    autoOpen: true as const,
  };

  const trigger = (open: () => void) => <AutoOpen open={open} />;

  switch (game.game_type) {
    case "soup":
      return (
        <SoupGame
          {...commonProps}
          customSentences={itemsToSoupSentences(game.content.items || [])}
          customInstruction={game.content.instruction}
          guestToken={guestToken}
          renderTrigger={trigger}
        />
      );
    case "plane":
      return <PlaneGame {...commonProps} renderTrigger={trigger} />;
    case "tictactoe":
      return <TicTacToeGame {...commonProps} renderTrigger={trigger} />;
    case "blaster":
      return <BlasterGame {...commonProps} renderTrigger={trigger} />;
    case "match_pairs":
      return <MatchPairsGame {...commonProps} renderTrigger={trigger} />;
    case "puzzle":
      return <PuzzleGame {...commonProps} renderTrigger={trigger} />;
    case "froggy":
      return (
        <FroggyGameLauncher
          courseId={commonProps.courseId}
          courseTitle={commonProps.courseTitle}
          words={words}
          moduleId={game.module_id}
          gameId={game.id}
          onClose={onClose}
          renderTrigger={trigger}
        />
      );
    default:
      return (
        <div className="p-8 text-center">
          <p>Неизвестный тип игры</p>
          <Button onClick={onClose} className="mt-4">Закрыть <X className="w-4 h-4 ml-1" /></Button>
        </div>
      );
  }
}
