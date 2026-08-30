import { supabase } from '@/integrations/supabase/client';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  xp_reward: number;
  condition_type: string;
  condition_value: number;
  earned: boolean;
  earned_at?: string;
}

export interface WordMastery {
  id: string;
  user_id: string;
  word_id: string;
  mastery_level: number;
  correct_count: number;
  incorrect_count: number;
  streak: number;
  last_reviewed_at: string | null;
  next_review_at: string | null;
}

export interface UserAnswer {
  id: string;
  user_id: string;
  word_id: string;
  is_correct: boolean;
  exercise_type: string;
  user_answer: string | null;
  response_time_ms: number | null;
  created_at: string;
}

// SRS intervals in hours
const SRS_INTERVALS = [4, 8, 24, 72, 168, 336, 672]; // 4h, 8h, 1d, 3d, 1w, 2w, 4w

export const progressService = {
  async getAchievements(userId: string): Promise<Achievement[]> {
    const { data: allAchievements } = await supabase
      .from('achievements')
      .select('*')
      .order('condition_value', { ascending: true });

    const { data: userAchievements } = await supabase
      .from('user_achievements')
      .select('achievement_id, earned_at')
      .eq('user_id', userId);

    const earnedIds = new Set(userAchievements?.map((ua) => ua.achievement_id) || []);
    const earnedMap = new Map(
      userAchievements?.map((ua) => [ua.achievement_id, ua.earned_at]) || []
    );

    return (allAchievements || []).map((a) => ({
      ...a,
      earned: earnedIds.has(a.id),
      earned_at: earnedMap.get(a.id),
    }));
  },

  async getWordMastery(userId: string, moduleId?: string): Promise<WordMastery[]> {
    let query = supabase
      .from('word_mastery')
      .select('*')
      .eq('user_id', userId);

    if (moduleId) {
      // Filter by words in specific module
      const { data: moduleWords } = await supabase
        .from('words')
        .select('id')
        .eq('module_id', moduleId);

      const wordIds = moduleWords?.map((w) => w.id) || [];
      if (wordIds.length > 0) {
        query = query.in('word_id', wordIds);
      }
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async recordAnswer(params: {
    userId: string;
    wordId: string;
    isCorrect: boolean;
    exerciseType: string;
    userAnswer?: string;
    responseTimeMs?: number;
  }): Promise<void> {
    const { error } = await supabase.from('user_answers').insert({
      user_id: params.userId,
      word_id: params.wordId,
      is_correct: params.isCorrect,
      exercise_type: params.exerciseType,
      user_answer: params.userAnswer || null,
      response_time_ms: params.responseTimeMs || null,
    });

    if (error) throw error;
  },

  async updateWordMastery(
    userId: string,
    wordId: string,
    isCorrect: boolean,
    currentMastery?: WordMastery
  ): Promise<WordMastery | null> {
    const now = new Date();
    
    if (!currentMastery) {
      // Create new mastery record
      const newMastery = {
        user_id: userId,
        word_id: wordId,
        mastery_level: isCorrect ? 1 : 0,
        correct_count: isCorrect ? 1 : 0,
        incorrect_count: isCorrect ? 0 : 1,
        streak: isCorrect ? 1 : 0,
        last_reviewed_at: now.toISOString(),
        next_review_at: new Date(
          now.getTime() + SRS_INTERVALS[0] * 60 * 60 * 1000
        ).toISOString(),
      };

      const { data, error } = await supabase
        .from('word_mastery')
        .insert(newMastery)
        .select()
        .single();

      if (error) throw error;
      return data;
    }

    // Update existing mastery
    const newStreak = isCorrect ? currentMastery.streak + 1 : 0;
    const newMasteryLevel = isCorrect
      ? Math.min(currentMastery.mastery_level + 1, 7)
      : Math.max(currentMastery.mastery_level - 1, 0);

    const intervalIndex = Math.min(newMasteryLevel, SRS_INTERVALS.length - 1);
    const nextReview = new Date(
      now.getTime() + SRS_INTERVALS[intervalIndex] * 60 * 60 * 1000
    );

    const updates = {
      mastery_level: newMasteryLevel,
      correct_count: currentMastery.correct_count + (isCorrect ? 1 : 0),
      incorrect_count: currentMastery.incorrect_count + (isCorrect ? 0 : 1),
      streak: newStreak,
      last_reviewed_at: now.toISOString(),
      next_review_at: nextReview.toISOString(),
    };

    const { data, error } = await supabase
      .from('word_mastery')
      .update(updates)
      .eq('id', currentMastery.id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getDueWords(userId: string, courseId?: string, limit = 20): Promise<string[]> {
    const now = new Date().toISOString();

    let query = supabase
      .from('word_mastery')
      .select('word_id')
      .eq('user_id', userId)
      .lte('next_review_at', now)
      .order('next_review_at', { ascending: true })
      .limit(limit);

    const { data, error } = await query;
    if (error) throw error;

    return data?.map((m) => m.word_id) || [];
  },

  async checkAndAwardAchievements(userId: string): Promise<void> {
    // Get user stats
    const { data: profile } = await supabase
      .from('profiles')
      .select('xp, level, streak_days')
      .eq('id', userId)
      .maybeSingle();

    if (!profile) return;

    // Get all unearned achievements
    const { data: allAchievements } = await supabase
      .from('achievements')
      .select('*');

    const { data: earnedAchievements } = await supabase
      .from('user_achievements')
      .select('achievement_id')
      .eq('user_id', userId);

    const earnedIds = new Set(earnedAchievements?.map((a) => a.achievement_id) || []);

    // Check each unearned achievement
    const toAward: string[] = [];

    for (const achievement of allAchievements || []) {
      if (earnedIds.has(achievement.id)) continue;

      let earned = false;
      switch (achievement.condition_type) {
        case 'xp':
          earned = profile.xp >= achievement.condition_value;
          break;
        case 'level':
          earned = profile.level >= achievement.condition_value;
          break;
        case 'streak':
          earned = profile.streak_days >= achievement.condition_value;
          break;
        // Add more condition types as needed
      }

      if (earned) {
        toAward.push(achievement.id);
      }
    }

    // Award achievements
    if (toAward.length > 0) {
      await supabase.from('user_achievements').insert(
        toAward.map((id) => ({ user_id: userId, achievement_id: id }))
      );
    }
  },

  async updateDailyGoal(
    userId: string,
    updates: { earnedXp?: number; wordsLearned?: number; exercisesCompleted?: number }
  ): Promise<void> {
    const today = new Date().toISOString().split('T')[0];

    const { data: existing } = await supabase
      .from('daily_goals')
      .select('*')
      .eq('user_id', userId)
      .eq('date', today)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('daily_goals')
        .update({
          earned_xp: (existing.earned_xp || 0) + (updates.earnedXp || 0),
          words_learned: (existing.words_learned || 0) + (updates.wordsLearned || 0),
          exercises_completed:
            (existing.exercises_completed || 0) + (updates.exercisesCompleted || 0),
        })
        .eq('id', existing.id);
    } else {
      // Read the user's preferred daily XP goal from their profile so a new
      // day's row inherits the value they picked (in onboarding or settings),
      // instead of silently falling back to the DB default.
      const { data: profile } = await supabase
        .from('profiles')
        .select('daily_xp_goal')
        .eq('id', userId)
        .maybeSingle();
      const targetXp =
        (profile as { daily_xp_goal?: number } | null)?.daily_xp_goal ?? 50;

      await supabase.from('daily_goals').insert({
        user_id: userId,
        date: today,
        target_xp: targetXp,
        earned_xp: updates.earnedXp || 0,
        words_learned: updates.wordsLearned || 0,
        exercises_completed: updates.exercisesCompleted || 0,
      });
    }
  },
};
