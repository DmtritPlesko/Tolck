import { create } from 'zustand';
import { progressService, Achievement, WordMastery, UserAnswer } from '@/services/progressService';

interface ProgressState {
  // Data
  achievements: Achievement[];
  wordMastery: Map<string, WordMastery>;
  recentAnswers: UserAnswer[];
  
  // Stats
  totalWordsLearned: number;
  totalCorrectAnswers: number;
  totalIncorrectAnswers: number;
  
  // Loading
  isLoading: boolean;
  
  // Actions
  setAchievements: (achievements: Achievement[]) => void;
  
  // Async actions
  fetchAchievements: (userId: string) => Promise<void>;
  fetchWordMastery: (userId: string, courseId?: string) => Promise<void>;
  recordAnswer: (params: {
    userId: string;
    wordId: string;
    isCorrect: boolean;
    exerciseType: string;
    userAnswer?: string;
    responseTimeMs?: number;
  }) => Promise<void>;
  updateWordMastery: (userId: string, wordId: string, isCorrect: boolean) => Promise<void>;
  checkAndAwardAchievements: (userId: string) => Promise<void>;
  reset: () => void;
}

export const useProgressStore = create<ProgressState>((set, get) => ({
  achievements: [],
  wordMastery: new Map(),
  recentAnswers: [],
  totalWordsLearned: 0,
  totalCorrectAnswers: 0,
  totalIncorrectAnswers: 0,
  isLoading: false,

  setAchievements: (achievements) => set({ achievements }),

  fetchAchievements: async (userId) => {
    set({ isLoading: true });
    try {
      const achievements = await progressService.getAchievements(userId);
      set({ achievements });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchWordMastery: async (userId, courseId) => {
    set({ isLoading: true });
    try {
      const masteryList = await progressService.getWordMastery(userId, courseId);
      const masteryMap = new Map(masteryList.map((m) => [m.word_id, m]));
      
      const totalLearned = masteryList.filter((m) => m.mastery_level >= 3).length;
      const totalCorrect = masteryList.reduce((sum, m) => sum + m.correct_count, 0);
      const totalIncorrect = masteryList.reduce((sum, m) => sum + m.incorrect_count, 0);
      
      set({
        wordMastery: masteryMap,
        totalWordsLearned: totalLearned,
        totalCorrectAnswers: totalCorrect,
        totalIncorrectAnswers: totalIncorrect,
      });
    } finally {
      set({ isLoading: false });
    }
  },

  recordAnswer: async (params) => {
    await progressService.recordAnswer(params);
    
    // Update local stats
    const { totalCorrectAnswers, totalIncorrectAnswers } = get();
    if (params.isCorrect) {
      set({ totalCorrectAnswers: totalCorrectAnswers + 1 });
    } else {
      set({ totalIncorrectAnswers: totalIncorrectAnswers + 1 });
    }
  },

  updateWordMastery: async (userId, wordId, isCorrect) => {
    const { wordMastery } = get();
    const currentMastery = wordMastery.get(wordId);
    
    const updatedMastery = await progressService.updateWordMastery(
      userId,
      wordId,
      isCorrect,
      currentMastery
    );
    
    if (updatedMastery) {
      const newMasteryMap = new Map(wordMastery);
      newMasteryMap.set(wordId, updatedMastery);
      set({ wordMastery: newMasteryMap });
    }
  },

  checkAndAwardAchievements: async (userId) => {
    await progressService.checkAndAwardAchievements(userId);
    // Refresh achievements after checking
    await get().fetchAchievements(userId);
  },

  reset: () => set({
    achievements: [],
    wordMastery: new Map(),
    recentAnswers: [],
    totalWordsLearned: 0,
    totalCorrectAnswers: 0,
    totalIncorrectAnswers: 0,
  }),
}));
