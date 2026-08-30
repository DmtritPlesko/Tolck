import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp_reward: number;
  condition_type: string;
  condition_value: number;
}

export const useAchievements = () => {
  const checkAndAwardAchievements = useCallback(async (userId: string) => {
    try {
      // Fetch all achievements
      const { data: achievements } = await supabase
        .from("achievements")
        .select("*");

      if (!achievements) return;

      // Fetch already earned achievements
      const { data: earnedAchievements } = await supabase
        .from("user_achievements")
        .select("achievement_id")
        .eq("user_id", userId);

      const earnedIds = new Set(earnedAchievements?.map(ea => ea.achievement_id) || []);

      // Fetch user profile for streak
      const { data: profile } = await supabase
        .from("profiles")
        .select("streak_days, xp")
        .eq("id", userId)
        .maybeSingle();

      // Fetch word mastery count (words with mastery_level >= 1)
      const { count: wordsLearned } = await supabase
        .from("word_mastery")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("mastery_level", 1);

      const newlyEarned: Achievement[] = [];

      for (const achievement of achievements) {
        // Skip already earned
        if (earnedIds.has(achievement.id)) continue;

        let conditionMet = false;

        switch (achievement.condition_type) {
          case "words_learned":
            conditionMet = (wordsLearned || 0) >= achievement.condition_value;
            break;
          case "streak_days":
            conditionMet = (profile?.streak_days || 0) >= achievement.condition_value;
            break;
          case "xp_earned":
            conditionMet = (profile?.xp || 0) >= achievement.condition_value;
            break;
        }

        if (conditionMet) {
          // Award achievement
          const { error } = await supabase
            .from("user_achievements")
            .insert({
              user_id: userId,
              achievement_id: achievement.id,
            });

          if (!error) {
            newlyEarned.push(achievement);

            // Award XP for achievement
            if (achievement.xp_reward > 0) {
              await supabase
                .from("profiles")
                .update({ xp: (profile?.xp || 0) + achievement.xp_reward })
                .eq("id", userId);
            }
          }
        }
      }

      // Show toast for each new achievement
      for (const achievement of newlyEarned) {
        toast.success(
          `🏆 Достижение получено: ${achievement.name}!`,
          {
            description: `${achievement.description} (+${achievement.xp_reward} XP)`,
            duration: 5000,
          }
        );
      }

      return newlyEarned;
    } catch (error) {
      console.error("Error checking achievements:", error);
      return [];
    }
  }, []);

  return { checkAndAwardAchievements };
};
