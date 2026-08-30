import { SwipeFlashcardDeck, SwipeCardData } from "@/components/flashcards/SwipeFlashcardDeck";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

interface FlashcardsExerciseProps {
  settings: {
    cards?: Array<{ id?: string; word: string; translation: string; hint?: string; transcription?: string | null }>;
  };
  moduleId?: string | null;
  onComplete?: () => void;
}

export function FlashcardsExercise({ settings, moduleId, onComplete }: FlashcardsExerciseProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const rawCards = settings?.cards || [];

  const cards: SwipeCardData[] = rawCards.map((c) => ({
    id: c.id,
    front: c.word,
    back: c.translation,
    hint: c.hint,
    transcription: c.transcription ?? null,
  }));

  const addToDictionary = async (card: SwipeCardData) => {
    if (!user) return;
    try {
      let wordId = card.id;
      if (!wordId) {
        // Scope lookup to the current module so we never grab a homonym
        // that belongs to a different language.
        if (!moduleId) return;
        const { data } = await supabase
          .from("words")
          .select("id")
          .eq("module_id", moduleId)
          .ilike("word", card.front)
          .limit(1)
          .maybeSingle();
        wordId = data?.id;
      }
      if (!wordId) return;
      const { error } = await supabase
        .from("user_dictionary")
        .insert({ user_id: user.id, word_id: wordId });
      if (error && error.code !== "23505") return;
      toast({ title: "Добавлено в словарь", description: card.front });
    } catch {
      // ignore
    }
  };

  const removeFromDictionary = async (card: SwipeCardData) => {
    if (!user || !card.id) return;
    try {
      await supabase
        .from("user_dictionary")
        .delete()
        .eq("user_id", user.id)
        .eq("word_id", card.id);
    } catch {
      // ignore
    }
  };

  return (
    <SwipeFlashcardDeck
      cards={cards}
      onSwipe={(card, direction) => {
        if (direction === "left") addToDictionary(card);
      }}
      onUndo={(card, direction) => {
        if (direction === "left") removeFromDictionary(card);
      }}
      onComplete={onComplete}
    />
  );
}
