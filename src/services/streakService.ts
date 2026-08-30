import { supabase } from '@/integrations/supabase/client';

export interface ActivityDay {
  date: string;
  exercisesCompleted: number;
  wordsLearned: number;
  earnedXp: number;
  isActive: boolean;
}

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
  lastWeekActivity: ActivityDay[];
  totalWordsLearned: number;
  totalExercisesCompleted: number;
}

/**
 * Get local date string in YYYY-MM-DD format
 */
const getLocalDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Get today's date in local timezone
 */
const getLocalToday = (): Date => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
};

export const streakService = {
  /**
   * Get the last 7 days of activity for a user
   */
  async getLastWeekActivity(userId: string): Promise<ActivityDay[]> {
    const today = getLocalToday();
    const days: ActivityDay[] = [];

    // Generate last 7 days (Monday to Sunday of current week)
    const currentDayOfWeek = today.getDay();
    const mondayOffset = currentDayOfWeek === 0 ? -6 : 1 - currentDayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      days.push({
        date: getLocalDateString(date),
        exercisesCompleted: 0,
        wordsLearned: 0,
        earnedXp: 0,
        isActive: false,
      });
    }

    // Fetch daily_goals for this week
    const startDate = days[0].date;
    const endDate = days[6].date;

    const { data: dailyGoals } = await supabase
      .from('daily_goals')
      .select('date, exercises_completed, words_learned, earned_xp')
      .eq('user_id', userId)
      .gte('date', startDate)
      .lte('date', endDate);

    // Map data to days
    if (dailyGoals) {
      for (const goal of dailyGoals) {
        const dayIndex = days.findIndex(d => d.date === goal.date);
        if (dayIndex !== -1) {
          days[dayIndex] = {
            ...days[dayIndex],
            exercisesCompleted: goal.exercises_completed || 0,
            wordsLearned: goal.words_learned || 0,
            earnedXp: goal.earned_xp || 0,
            isActive: (goal.exercises_completed || 0) > 0,
          };
        }
      }
    }

    return days;
  },

  /**
   * Calculate current streak based on daily activity
   */
  async calculateStreak(userId: string): Promise<{ currentStreak: number; longestStreak: number }> {
    // Get all daily goals ordered by date descending
    const { data: goals } = await supabase
      .from('daily_goals')
      .select('date, exercises_completed')
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (!goals || goals.length === 0) {
      return { currentStreak: 0, longestStreak: 0 };
    }

    const today = getLocalToday();
    const todayStr = getLocalDateString(today);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = getLocalDateString(yesterday);

    // Find active days (exercises_completed > 0)
    const activeDays = new Set(
      goals
        .filter(g => (g.exercises_completed || 0) > 0)
        .map(g => g.date)
    );

    // Calculate current streak
    let currentStreak = 0;
    let checkDate = new Date(today);

    // Check if today or yesterday was active (streak is still valid)
    const todayActive = activeDays.has(todayStr);
    const yesterdayActive = activeDays.has(yesterdayStr);

    if (!todayActive && !yesterdayActive) {
      // Streak is broken
      currentStreak = 0;
    } else {
      // Start counting from today or yesterday
      if (todayActive) {
        // Today is active - count it as 1 and continue backwards from yesterday
        currentStreak = 1;
        checkDate = new Date(yesterday);
        
        // Count backwards from yesterday
        while (true) {
          const checkStr = getLocalDateString(checkDate);
          if (activeDays.has(checkStr)) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      } else {
        // Yesterday was active, today not yet - streak continues from yesterday
        // Start counting from yesterday
        checkDate = new Date(yesterday);
        
        // Count backwards starting from yesterday
        while (true) {
          const checkStr = getLocalDateString(checkDate);
          if (activeDays.has(checkStr)) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }
    }

    // Calculate longest streak
    let longestStreak = 0;
    let tempStreak = 0;
    const sortedDates = Array.from(activeDays).sort();

    for (let i = 0; i < sortedDates.length; i++) {
      if (i === 0) {
        tempStreak = 1;
      } else {
        const prevDate = new Date(sortedDates[i - 1]);
        const currDate = new Date(sortedDates[i]);
        const diffDays = Math.round((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
          tempStreak++;
        } else {
          longestStreak = Math.max(longestStreak, tempStreak);
          tempStreak = 1;
        }
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    return { currentStreak, longestStreak };
  },

  /**
   * Get total words learned count
   */
  async getTotalWordsLearned(userId: string): Promise<number> {
    const { count } = await supabase
      .from('word_mastery')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('mastery_level', 1);

    return count || 0;
  },

  /**
   * Get total exercises completed
   */
  async getTotalExercises(userId: string): Promise<number> {
    const { count } = await supabase
      .from('user_answers')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    return count || 0;
  },

  /**
   * Get full streak data for a user
   */
  async getStreakData(userId: string): Promise<StreakData> {
    const [lastWeekActivity, streakCalc, totalWords, totalExercises, profile] = await Promise.all([
      this.getLastWeekActivity(userId),
      this.calculateStreak(userId),
      this.getTotalWordsLearned(userId),
      this.getTotalExercises(userId),
      supabase
        .from('profiles')
        .select('last_activity_at')
        .eq('id', userId)
        .maybeSingle(),
    ]);

    return {
      currentStreak: streakCalc.currentStreak,
      longestStreak: streakCalc.longestStreak,
      lastActivityDate: profile.data?.last_activity_at || null,
      lastWeekActivity,
      totalWordsLearned: totalWords,
      totalExercisesCompleted: totalExercises,
    };
  },

  /**
   * Record an exercise completion and update streak
   */
  async recordActivity(userId: string, params: {
    exerciseType: string;
    wordsCount?: number;
    xpEarned?: number;
  }): Promise<void> {
    const today = getLocalDateString(getLocalToday());
    const now = new Date().toISOString();

    // Update or create daily goal
    const { data: existing } = await supabase
      .from('daily_goals')
      .select('*')
      .eq('user_id', userId)
      .eq('date', today)
      .maybeSingle();

    const wasActiveBefore = !!existing && (existing.exercises_completed || 0) > 0;

    if (existing) {
      await supabase
        .from('daily_goals')
        .update({
          exercises_completed: (existing.exercises_completed || 0) + 1,
          words_learned: (existing.words_learned || 0) + (params.wordsCount || 0),
          earned_xp: (existing.earned_xp || 0) + (params.xpEarned || 0),
        })
        .eq('id', existing.id);
    } else {
      await supabase.from('daily_goals').insert({
        user_id: userId,
        date: today,
        exercises_completed: 1,
        words_learned: params.wordsCount || 0,
        earned_xp: params.xpEarned || 0,
      });
    }

    // Update profile streak and last activity
    const { currentStreak, longestStreak } = await this.calculateStreak(userId);

    await supabase
      .from('profiles')
      .update({
        streak_days: currentStreak,
        last_activity_at: now,
      })
      .eq('id', userId);

    // First activity of the day → streak extended. Emit a global event so
    // the UI can show a celebration overlay without navigating to Dashboard.
    if (!wasActiveBefore && typeof window !== 'undefined') {
      const celebratedKey = `streak_celebrated_${today}`;
      if (!localStorage.getItem(celebratedKey)) {
        localStorage.setItem(celebratedKey, '1');
        window.dispatchEvent(new CustomEvent('streak:extended', {
          detail: { currentStreak, longestStreak },
        }));
      }
    }
  },
};
