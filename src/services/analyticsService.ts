import { supabase } from '@/integrations/supabase/client';

export interface StudentStats {
  id: string;
  display_name: string;
  xp: number;
  level: number;
  streak_days: number;
  avatar_url: string | null;
  words_learned: number;
  total_answers: number;
  correct_answers: number;
  accuracy: number;
  last_activity: string | null;
  weak_words: WeakWord[];
  daily_activity: DailyActivity[];
}

export interface WeakWord {
  id: string;
  word: string;
  translation: string;
  incorrect_count: number;
  correct_count: number;
  mastery_level: number;
}

export interface DailyActivity {
  date: string;
  xp_earned: number;
  words_learned: number;
  exercises_completed: number;
}

export interface ModuleAnalytics {
  module_id: string;
  module_title: string;
  total_words: number;
  students_count: number;
  average_mastery: number;
  completion_rate: number;
  difficult_words: DifficultWord[];
}

export interface DifficultWord {
  word_id: string;
  word: string;
  translation: string;
  error_rate: number;
  total_attempts: number;
}

export const analyticsService = {
  async getStudentStats(supervisorId: string): Promise<StudentStats[]> {
    // Get relationships
    const { data: relationships } = await supabase
      .from('user_relationships')
      .select('child_user_id')
      .eq('parent_user_id', supervisorId);

    if (!relationships || relationships.length === 0) {
      return [];
    }

    const studentIds = relationships.map(r => r.child_user_id);

    // Get profiles
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', studentIds);

    // Get stats for each student
    const statsPromises = (profiles || []).map(async (profile) => {
      // Get word mastery stats
      const { data: mastery } = await supabase
        .from('word_mastery')
        .select('*')
        .eq('user_id', profile.id);

      const wordsLearned = mastery?.filter(m => m.mastery_level >= 3).length || 0;
      const totalCorrect = mastery?.reduce((sum, m) => sum + m.correct_count, 0) || 0;
      const totalIncorrect = mastery?.reduce((sum, m) => sum + m.incorrect_count, 0) || 0;
      const totalAnswers = totalCorrect + totalIncorrect;
      const accuracy = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

      // Get weak words (low mastery, high error count)
      const weakWordsData = mastery
        ?.filter(m => m.incorrect_count > 0 && m.mastery_level < 3)
        .sort((a, b) => b.incorrect_count - a.incorrect_count)
        .slice(0, 5) || [];

      // Fetch word details for weak words
      const weakWordIds = weakWordsData.map(w => w.word_id);
      const { data: wordDetails } = weakWordIds.length > 0
        ? await supabase
            .from('words')
            .select('id, word, translation')
            .in('id', weakWordIds)
        : { data: [] };

      const weakWords: WeakWord[] = weakWordsData.map(wm => {
        const word = wordDetails?.find(w => w.id === wm.word_id);
        return {
          id: wm.word_id,
          word: word?.word || '',
          translation: word?.translation || '',
          incorrect_count: wm.incorrect_count,
          correct_count: wm.correct_count,
          mastery_level: wm.mastery_level,
        };
      });

      // Get daily activity (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const { data: dailyGoals } = await supabase
        .from('daily_goals')
        .select('*')
        .eq('user_id', profile.id)
        .gte('date', sevenDaysAgo.toISOString().split('T')[0])
        .order('date', { ascending: true });

      const dailyActivity: DailyActivity[] = (dailyGoals || []).map(g => ({
        date: g.date,
        xp_earned: g.earned_xp,
        words_learned: g.words_learned,
        exercises_completed: g.exercises_completed,
      }));

      return {
        id: profile.id,
        display_name: profile.display_name,
        xp: profile.xp,
        level: profile.level,
        streak_days: profile.streak_days,
        avatar_url: profile.avatar_url,
        words_learned: wordsLearned,
        total_answers: totalAnswers,
        correct_answers: totalCorrect,
        accuracy,
        last_activity: profile.last_activity_at,
        weak_words: weakWords,
        daily_activity: dailyActivity,
      };
    });

    return Promise.all(statsPromises);
  },

  async getStudentDetailedStats(studentId: string): Promise<StudentStats | null> {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', studentId)
      .maybeSingle();

    if (!profile) return null;

    // Same logic as above but for single student
    const { data: mastery } = await supabase
      .from('word_mastery')
      .select('*')
      .eq('user_id', studentId);

    const wordsLearned = mastery?.filter(m => m.mastery_level >= 3).length || 0;
    const totalCorrect = mastery?.reduce((sum, m) => sum + m.correct_count, 0) || 0;
    const totalIncorrect = mastery?.reduce((sum, m) => sum + m.incorrect_count, 0) || 0;
    const totalAnswers = totalCorrect + totalIncorrect;
    const accuracy = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

    const weakWordsData = mastery
      ?.filter(m => m.incorrect_count > 0 && m.mastery_level < 3)
      .sort((a, b) => b.incorrect_count - a.incorrect_count)
      .slice(0, 10) || [];

    const weakWordIds = weakWordsData.map(w => w.word_id);
    const { data: wordDetails } = weakWordIds.length > 0
      ? await supabase
          .from('words')
          .select('id, word, translation')
          .in('id', weakWordIds)
      : { data: [] };

    const weakWords: WeakWord[] = weakWordsData.map(wm => {
      const word = wordDetails?.find(w => w.id === wm.word_id);
      return {
        id: wm.word_id,
        word: word?.word || '',
        translation: word?.translation || '',
        incorrect_count: wm.incorrect_count,
        correct_count: wm.correct_count,
        mastery_level: wm.mastery_level,
      };
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: dailyGoals } = await supabase
      .from('daily_goals')
      .select('*')
      .eq('user_id', studentId)
      .gte('date', sevenDaysAgo.toISOString().split('T')[0])
      .order('date', { ascending: true });

    const dailyActivity: DailyActivity[] = (dailyGoals || []).map(g => ({
      date: g.date,
      xp_earned: g.earned_xp,
      words_learned: g.words_learned,
      exercises_completed: g.exercises_completed,
    }));

    return {
      id: profile.id,
      display_name: profile.display_name,
      xp: profile.xp,
      level: profile.level,
      streak_days: profile.streak_days,
      avatar_url: profile.avatar_url,
      words_learned: wordsLearned,
      total_answers: totalAnswers,
      correct_answers: totalCorrect,
      accuracy,
      last_activity: profile.last_activity_at,
      weak_words: weakWords,
      daily_activity: dailyActivity,
    };
  },

  async getModuleAnalytics(userId: string): Promise<ModuleAnalytics[]> {
    const { data: modules } = await supabase
      .from('modules')
      .select('id, title')
      .eq('owner_id', userId);

    if (!modules) return [];

    const analyticsPromises = modules.map(async (module) => {
      // Get words count
      const { count: wordsCount } = await supabase
        .from('words')
        .select('*', { count: 'exact', head: true })
        .eq('module_id', module.id);

      // Get word IDs for this module
      const { data: words } = await supabase
        .from('words')
        .select('id, word, translation')
        .eq('module_id', module.id);

      const wordIds = words?.map(w => w.id) || [];

      if (wordIds.length === 0) {
        return {
          module_id: module.id,
          module_title: module.title,
          total_words: 0,
          students_count: 0,
          average_mastery: 0,
          completion_rate: 0,
          difficult_words: [],
        };
      }

      // Get mastery data for these words
      const { data: masteryData } = await supabase
        .from('word_mastery')
        .select('*')
        .in('word_id', wordIds);

      // Calculate average mastery
      const avgMastery = masteryData && masteryData.length > 0
        ? masteryData.reduce((sum, m) => sum + m.mastery_level, 0) / masteryData.length
        : 0;

      // Get unique students
      const uniqueStudents = new Set(masteryData?.map(m => m.user_id) || []);

      // Calculate completion rate
      const completedWords = masteryData?.filter(m => m.mastery_level >= 3).length || 0;
      const totalPossible = wordIds.length * uniqueStudents.size;
      const completionRate = totalPossible > 0 ? (completedWords / totalPossible) * 100 : 0;

      // Find difficult words (highest error rate)
      const wordErrorRates = wordIds.map(wordId => {
        const wordMastery = masteryData?.filter(m => m.word_id === wordId) || [];
        const totalAttempts = wordMastery.reduce((sum, m) => sum + m.correct_count + m.incorrect_count, 0);
        const totalErrors = wordMastery.reduce((sum, m) => sum + m.incorrect_count, 0);
        const errorRate = totalAttempts > 0 ? (totalErrors / totalAttempts) * 100 : 0;
        const word = words?.find(w => w.id === wordId);
        return {
          word_id: wordId,
          word: word?.word || '',
          translation: word?.translation || '',
          error_rate: Math.round(errorRate),
          total_attempts: totalAttempts,
        };
      });

      const difficultWords = wordErrorRates
        .filter(w => w.total_attempts > 0)
        .sort((a, b) => b.error_rate - a.error_rate)
        .slice(0, 5);

      return {
        module_id: module.id,
        module_title: module.title,
        total_words: wordsCount || 0,
        students_count: uniqueStudents.size,
        average_mastery: Math.round(avgMastery * 10) / 10,
        completion_rate: Math.round(completionRate),
        difficult_words: difficultWords,
      };
    });

    return Promise.all(analyticsPromises);
  },

  generateRecommendations(stats: StudentStats): string[] {
    const recommendations: string[] = [];

    // Check accuracy
    if (stats.accuracy < 60) {
      recommendations.push('📚 Низкая точность ответов. Рекомендуется повторить базовые слова.');
    } else if (stats.accuracy < 80) {
      recommendations.push('💡 Хорошая точность! Продолжайте практиковаться для закрепления.');
    }

    // Check streak
    if (stats.streak_days === 0) {
      recommendations.push('🔥 Нет серии занятий. Мотивируйте ученика заниматься каждый день.');
    } else if (stats.streak_days >= 7) {
      recommendations.push('🌟 Отличная серия! Ученик занимается регулярно.');
    }

    // Check weak words
    if (stats.weak_words.length > 5) {
      recommendations.push(`⚠️ Много сложных слов (${stats.weak_words.length}). Создайте дополнительные упражнения.`);
    }

    // Check activity
    const recentActivity = stats.daily_activity.slice(-3);
    const hasRecentActivity = recentActivity.some(a => a.exercises_completed > 0);
    if (!hasRecentActivity) {
      recommendations.push('📅 Ученик не занимался последние 3 дня. Напомните о занятиях.');
    }

    // Check words learned
    if (stats.words_learned < 10) {
      recommendations.push('📝 Мало выученных слов. Добавьте больше практики.');
    } else if (stats.words_learned >= 50) {
      recommendations.push('🎉 Отличный прогресс! Более 50 слов освоено.');
    }

    if (recommendations.length === 0) {
      recommendations.push('✅ Ученик хорошо справляется. Продолжайте в том же духе!');
    }

    return recommendations;
  },
};
