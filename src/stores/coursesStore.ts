import { create } from 'zustand';
import { coursesService, Course, Module, Word, AnalysisData } from '@/services/coursesService';

type DifficultyLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

interface WordInput {
  word: string;
  translation: string;
  transcription?: string | null;
  example_sentence?: string | null;
  example_translation?: string | null;
  difficulty?: DifficultyLevel;
  lesson_id?: string | null;
  audio_url?: string | null;
  image_url?: string | null;
}

interface ModuleUpdate {
  title?: string;
  description?: string | null;
  difficulty?: DifficultyLevel;
  is_public?: boolean;
  cover_image_url?: string | null;
}

interface WordUpdate {
  word?: string;
  translation?: string;
  transcription?: string | null;
  example_sentence?: string | null;
  example_translation?: string | null;
  difficulty?: DifficultyLevel;
  audio_url?: string | null;
  image_url?: string | null;
}

interface CoursesState {
  // Data
  courses: Course[];
  modules: Module[];
  currentModule: Module | null;
  currentWords: Word[];
  analysisData: AnalysisData | null;
  selectedWords: string[];
  
  // Loading states
  isLoading: boolean;
  isAnalyzing: boolean;
  isCreating: boolean;
  
  // Actions
  setCourses: (courses: Course[]) => void;
  setModules: (modules: Module[]) => void;
  setCurrentModule: (module: Module | null) => void;
  setCurrentWords: (words: Word[]) => void;
  setAnalysisData: (data: AnalysisData | null) => void;
  setSelectedWords: (words: string[]) => void;
  toggleWordSelection: (word: string) => void;
  
  // Async actions
  fetchCourses: (userId: string) => Promise<void>;
  fetchModules: (userId: string) => Promise<void>;
  fetchModule: (moduleId: string) => Promise<void>;
  fetchModuleWords: (moduleId: string) => Promise<void>;
  analyzeText: (text: string) => Promise<AnalysisData | null>;
  createModule: (params: {
    title: string;
    description?: string;
    difficulty: string;
    ownerId: string;
    courseId?: string;
    language?: string;
    words?: AnalysisData['words'];
  }) => Promise<Module | null>;
  updateModule: (moduleId: string, updates: ModuleUpdate) => Promise<void>;
  deleteModule: (moduleId: string) => Promise<void>;
  addWord: (moduleId: string, word: WordInput) => Promise<void>;
  updateWord: (wordId: string, updates: WordUpdate) => Promise<void>;
  deleteWord: (wordId: string) => Promise<void>;
  reset: () => void;
}

export const useCoursesStore = create<CoursesState>((set, get) => ({
  courses: [],
  modules: [],
  currentModule: null,
  currentWords: [],
  analysisData: null,
  selectedWords: [],
  isLoading: false,
  isAnalyzing: false,
  isCreating: false,

  setCourses: (courses) => set({ courses }),
  setModules: (modules) => set({ modules }),
  setCurrentModule: (currentModule) => set({ currentModule }),
  setCurrentWords: (currentWords) => set({ currentWords }),
  setAnalysisData: (analysisData) => set({ analysisData }),
  setSelectedWords: (selectedWords) => set({ selectedWords }),
  
  toggleWordSelection: (word) => {
    const { selectedWords } = get();
    set({
      selectedWords: selectedWords.includes(word)
        ? selectedWords.filter((w) => w !== word)
        : [...selectedWords, word],
    });
  },

  fetchCourses: async (userId) => {
    set({ isLoading: true });
    try {
      const courses = await coursesService.getCourses(userId);
      set({ courses });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchModules: async (userId) => {
    set({ isLoading: true });
    try {
      const modules = await coursesService.getModules(userId);
      set({ modules });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchModule: async (moduleId) => {
    set({ isLoading: true });
    try {
      const module = await coursesService.getModule(moduleId);
      set({ currentModule: module });
    } finally {
      set({ isLoading: false });
    }
  },

  fetchModuleWords: async (moduleId) => {
    set({ isLoading: true });
    try {
      const words = await coursesService.getModuleWords(moduleId);
      set({ currentWords: words });
    } finally {
      set({ isLoading: false });
    }
  },

  analyzeText: async (text) => {
    set({ isAnalyzing: true, analysisData: null, selectedWords: [] });
    try {
      const data = await coursesService.analyzeText(text);
      if (data) {
        set({
          analysisData: data,
          selectedWords: data.words.map((w) => w.word),
        });
      }
      return data;
    } finally {
      set({ isAnalyzing: false });
    }
  },

  createModule: async (params) => {
    set({ isCreating: true });
    try {
      const module = await coursesService.createModule(params);
      if (module) {
        const { modules } = get();
        set({ modules: [module, ...modules] });
      }
      return module;
    } finally {
      set({ isCreating: false });
    }
  },

  updateModule: async (moduleId, updates) => {
    await coursesService.updateModule(moduleId, updates as Parameters<typeof coursesService.updateModule>[1]);
    const { modules, currentModule } = get();
    set({
      modules: modules.map((m) => (m.id === moduleId ? { ...m, ...updates } : m)),
      currentModule: currentModule?.id === moduleId ? { ...currentModule, ...updates } : currentModule,
    });
  },

  deleteModule: async (moduleId) => {
    await coursesService.deleteModule(moduleId);
    const { modules } = get();
    set({ modules: modules.filter((m) => m.id !== moduleId) });
  },

  addWord: async (moduleId, word) => {
    const newWord = await coursesService.addWord(moduleId, word);
    if (newWord) {
      const { currentWords } = get();
      set({ currentWords: [...currentWords, newWord] });
    }
  },

  updateWord: async (wordId, updates) => {
    await coursesService.updateWord(wordId, updates as Parameters<typeof coursesService.updateWord>[1]);
    const { currentWords } = get();
    set({
      currentWords: currentWords.map((w) => (w.id === wordId ? { ...w, ...updates } : w)),
    });
  },

  deleteWord: async (wordId) => {
    await coursesService.deleteWord(wordId);
    const { currentWords } = get();
    set({ currentWords: currentWords.filter((w) => w.id !== wordId) });
  },

  reset: () => set({
    courses: [],
    modules: [],
    currentModule: null,
    currentWords: [],
    analysisData: null,
    selectedWords: [],
  }),
}));
