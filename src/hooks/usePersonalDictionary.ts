import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

export function usePersonalDictionary() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setSavedIds(new Set());
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("user_dictionary")
        .select("word_id")
        .eq("user_id", user.id);
      if (!cancelled) {
        setSavedIds(new Set((data || []).map((r) => r.word_id)));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const add = useCallback(
    async (wordId: string) => {
      if (!user) return;
      // Optimistic
      setSavedIds((prev) => new Set(prev).add(wordId));
      const { error } = await supabase
        .from("user_dictionary")
        .insert({ user_id: user.id, word_id: wordId });
      if (error && error.code !== "23505") {
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(wordId);
          return next;
        });
        toast({
          title: "Не удалось добавить",
          description: error.message,
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "Добавлено в словарь",
        description: "Слово сохранено в ваш личный словарь",
      });
    },
    [user, toast]
  );

  const remove = useCallback(
    async (wordId: string) => {
      if (!user) return;
      setSavedIds((prev) => {
        const next = new Set(prev);
        next.delete(wordId);
        return next;
      });
      await supabase
        .from("user_dictionary")
        .delete()
        .eq("user_id", user.id)
        .eq("word_id", wordId);
    },
    [user]
  );

  const has = useCallback((wordId: string) => savedIds.has(wordId), [savedIds]);

  return { savedIds, has, add, remove, loading };
}
