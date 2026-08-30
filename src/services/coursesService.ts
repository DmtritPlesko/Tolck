import { supabase } from '@/integrations/supabase/client';

// Word now references module_id instead of course_id
export interface Word {
  id: string;
  module_id: string | null;
  lesson_id: string | null;
  word: string;
  translation: string;
  transcription: string | null;
  example_sentence: string | null;
  example_translation: string | null;
  difficulty: string | null;
  audio_url: string | null;
  image_url: string | null;
  created_at: string;
}

// Course is now the language container (formerly folder)
export interface Course {
  id: string;
  name: string;
  description: string | null;
  cover_color: string;
  language_profile_id: string | null;
  owner_id: string;
  created_at: string;
  updated_at: string;
  modules?: Module[];
  module_count?: number;
  total_words?: number;
}

// Module is the learning content (formerly course)
export interface Module {
  id: string;
  title: string;
  description: string | null;
  difficulty: string | null;
  target_language: string;
  native_language: string;
  is_public: boolean;
  owner_id: string;
  course_id: string | null;
  cover_image_url: string | null;
  created_at: string;
  updated_at: string;
  word_count?: number;
  lesson_count?: number;
  words?: Word[];
}

export interface AnalysisData {
  detected_language: string;
  language_name: string;
  topic: string;
  difficulty_level: string;
  words: Array<{
    word: string;
    translation: string;
    transcription?: string;
    part_of_speech: string;
    difficulty: string;
    example_sentence?: string;
    example_translation?: string;
  }>;
}

export const coursesService = {
  // Get all courses (language containers) for a user — single RPC call
  async getCourses(userId: string): Promise<Course[]> {
    const { data, error } = await supabase.rpc('get_courses_with_stats', {
      _user_id: userId,
    });

    if (error) throw error;

    return (data || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      cover_color: row.cover_color,
      language_profile_id: row.language_profile_id,
      owner_id: row.owner_id,
      created_at: row.created_at,
      updated_at: row.updated_at,
      module_count: Number(row.module_count),
      total_words: Number(row.total_words),
    }));
  },

  // Get all modules for a user — single RPC call
  async getModules(userId: string): Promise<Module[]> {
    const { data, error } = await supabase.rpc('get_modules_with_stats', {
      _user_id: userId,
    });

    if (error) throw error;

    return (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      difficulty: row.difficulty,
      target_language: row.target_language,
      native_language: row.native_language,
      is_public: row.is_public,
      owner_id: row.owner_id,
      course_id: row.course_id,
      cover_image_url: row.cover_image_url,
      created_at: row.created_at,
      updated_at: row.updated_at,
      word_count: Number(row.word_count),
      lesson_count: Number(row.lesson_count),
    }));
  },

  async getModule(moduleId: string): Promise<Module | null> {
    const { data, error } = await supabase
      .from('modules')
      .select('*')
      .eq('id', moduleId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async getModuleWords(moduleId: string): Promise<Word[]> {
    const { data, error } = await supabase
      .from('words')
      .select('*')
      .eq('module_id', moduleId)
      .order('created_at', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  async analyzeText(text: string): Promise<AnalysisData | null> {
    const { data, error } = await supabase.functions.invoke('analyze-text', {
      body: { text },
    });

    if (error) throw error;
    if (data.error) throw new Error(data.error);

    return data;
  },

  async createModule(params: {
    title: string;
    description?: string;
    difficulty: string;
    ownerId: string;
    courseId?: string;
    language?: string;
    words?: AnalysisData['words'];
  }): Promise<Module | null> {
    // If courseId provided, fetch course's language profile to get target_language
    let targetLanguage = params.language || 'en';
    
    if (params.courseId) {
      const { data: courseData } = await supabase
        .from('courses')
        .select('language_profile_id')
        .eq('id', params.courseId)
        .single();
      
      if (courseData?.language_profile_id) {
        const { data: profileData } = await supabase
          .from('language_profiles')
          .select('language_code, language_name')
          .eq('id', courseData.language_profile_id)
          .single();
        
        if (profileData?.language_code) {
          targetLanguage = profileData.language_code;
        }
      }
    }

    const { data: module, error: moduleError } = await supabase
      .from('modules')
      .insert({
        title: params.title,
        description: params.description || null,
        difficulty: params.difficulty as 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2',
        owner_id: params.ownerId,
        course_id: params.courseId || null,
        target_language: targetLanguage,
      })
      .select()
      .single();

    if (moduleError) throw moduleError;

    if (params.words && params.words.length > 0) {
      const wordsToAdd = params.words.map((w) => ({
        module_id: module.id,
        word: w.word,
        translation: w.translation,
        transcription: w.transcription || null,
        example_sentence: w.example_sentence || null,
        example_translation: w.example_translation || null,
        difficulty: w.difficulty as 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2',
      }));

      const { error: wordsError } = await supabase
        .from('words')
        .insert(wordsToAdd);

      if (wordsError) throw wordsError;
    }

    return { ...module, word_count: params.words?.length || 0, lesson_count: 0 };
  },

  async updateModule(moduleId: string, updates: Record<string, unknown>): Promise<void> {
    const { error } = await supabase
      .from('modules')
      .update(updates)
      .eq('id', moduleId);

    if (error) throw error;
  },

  async deleteModule(moduleId: string): Promise<void> {
    const { error } = await supabase
      .from('modules')
      .delete()
      .eq('id', moduleId);

    if (error) throw error;
  },

  async addWord(
    moduleId: string,
    word: {
      word: string;
      translation: string;
      transcription?: string | null;
      example_sentence?: string | null;
      example_translation?: string | null;
      difficulty?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
      lesson_id?: string | null;
      audio_url?: string | null;
      image_url?: string | null;
    }
  ): Promise<Word | null> {
    const { data, error } = await supabase
      .from('words')
      .insert({ ...word, module_id: moduleId })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async updateWord(wordId: string, updates: Record<string, unknown>): Promise<void> {
    const { error } = await supabase
      .from('words')
      .update(updates)
      .eq('id', wordId);

    if (error) throw error;
  },

  async deleteWord(wordId: string): Promise<void> {
    const { error } = await supabase
      .from('words')
      .delete()
      .eq('id', wordId);

    if (error) throw error;
  },
};
