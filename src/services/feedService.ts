import { supabase } from "@/integrations/supabase/client";

export type FeedContentType = "module" | "course" | "lesson" | "teacher_game";
export type AuthorRole = "student" | "teacher" | "parent" | null;

export interface FeedPostModule {
  module_id: string;
  title: string;
  cover_image_url: string | null;
  target_language: string | null;
  difficulty: string | null;
  topics: string[] | null;
  age_group: string | null;
  word_count: number;
  lesson_count: number;
}

export interface FeedPost {
  id: string;
  author_id: string;
  content_type: FeedContentType;
  content_id: string;
  title: string;
  description: string | null;
  target_language: string | null;
  cover_image_url: string | null;
  likes_count: number;
  copies_count: number;
  created_at: string;
  author_name: string | null;
  author_avatar_url: string | null;
  author_role: AuthorRole;
  liked_by_me: boolean;
  module_word_count: number | null;
  module_lesson_count: number | null;
  module_difficulty: string | null;
  module_topics: string[] | null;
  module_age_group: string | null;
  /** Every module attached to the post (primary first). Empty for non-module posts. */
  post_modules: FeedPostModule[];
}

export const feedService = {
  async list(languages?: string[]): Promise<FeedPost[]> {
    const { data, error } = await supabase.rpc("get_feed_posts", {
      _languages: languages && languages.length > 0 ? languages : null,
      _limit: 100,
      _offset: 0,
    });
    if (error) throw error;
    return ((data || []) as unknown as FeedPost[]).map((p) => ({
      ...p,
      post_modules: (p.post_modules || []) as FeedPostModule[],
    }));
  },

  async checkBannedWords(text: string): Promise<string[]> {
    const { data, error } = await supabase.rpc("check_banned_words", { _text: text });
    if (error) throw error;
    return (data || []) as string[];
  },

  async attachModules(postId: string, moduleIds: string[]) {
    if (!moduleIds.length) return;
    const { error } = await supabase
      .from("feed_post_modules")
      .insert(moduleIds.map((id, i) => ({ post_id: postId, module_id: id, order_index: i })));
    if (error) throw error;
  },

  async detachModule(postId: string, moduleId: string) {
    const { error } = await supabase
      .from("feed_post_modules")
      .delete()
      .eq("post_id", postId)
      .eq("module_id", moduleId);
    if (error) throw error;
  },


  async publish(params: {
    contentType: FeedContentType;
    contentId: string;
    title: string;
    description: string;
    targetLanguage: string | null;
    coverImageUrl: string | null;
    authorId: string;
    /** Additional modules published in the same post. */
    extraModuleIds?: string[];
  }) {
    const { data, error } = await supabase
      .from("feed_posts")
      .insert({
        author_id: params.authorId,
        content_type: params.contentType,
        content_id: params.contentId,
        title: params.title,
        description: params.description || null,
        target_language: params.targetLanguage,
        cover_image_url: params.coverImageUrl,
      })
      .select("id")
      .single();
    if (error) throw error;
    const postId = data.id as string;
    const extras = (params.extraModuleIds || []).filter((id) => id !== params.contentId);
    if (extras.length) await feedService.attachModules(postId, extras);
    return postId;
  },

  async toggleLike(postId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc("toggle_feed_like", { _post_id: postId });
    if (error) throw error;
    return data as boolean;
  },

  async copyModule(
    postId: string,
    targetCourseId: string | null,
    moduleId?: string | null,
  ): Promise<string> {
    const { data, error } = await supabase.rpc("copy_feed_module_to_course", {
      _post_id: postId,
      _target_course_id: targetCourseId,
      _module_id: moduleId ?? null,
    });
    if (error) throw error;
    return data as string;
  },


  async copyTeacherGame(postId: string, targetModuleId: string | null): Promise<string> {
    const { data, error } = await supabase.rpc("copy_feed_teacher_game", {
      _post_id: postId,
      _target_module_id: targetModuleId,
    });
    if (error) throw error;
    return data as string;
  },

  async getModulePreview(postId: string, moduleId?: string | null): Promise<{
    module_id: string;
    module_title: string;
    module_description: string | null;
    module_difficulty: string | null;
    module_cover_image_url: string | null;
    module_target_language: string | null;
    module_word_count: number;
    module_lesson_count: number;
    module_topics: string[] | null;
    module_age_group: string | null;
    lessons: Array<{
      id: string;
      title: string;
      description: string | null;
      order_index: number;
      word_count: number;
    }>;
  } | null> {
    const { data, error } = await supabase.rpc("get_feed_module_preview", {
      _post_id: postId,
      _module_id: moduleId ?? null,
    });

    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return {
      ...row,
      lessons: (row.lessons || []) as any,
    };
  },

  async getLessonPreview(
    postId: string,
    lessonId: string,
  ): Promise<{
    lesson_id: string;
    lesson_title: string;
    lesson_description: string | null;
    module_id: string;
    module_cover_image_url: string | null;
    blocks: Array<Record<string, any>>;
    words: Array<{ id: string; word: string; translation: string; transcription: string | null }>;
  } | null> {
    const { data, error } = await supabase.rpc("get_feed_lesson_preview", {
      _post_id: postId,
      _lesson_id: lessonId,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;
    return {
      ...(row as any),
      blocks: ((row as any).blocks || []) as any,
      words: ((row as any).words || []) as any,
    };
  },




  async update(
    postId: string,
    params: {
      title: string;
      description: string | null;
      contentId?: string;
      targetLanguage?: string | null;
      coverImageUrl?: string | null;
    },
  ): Promise<Partial<FeedPost>> {
    const patch: Record<string, unknown> = {
      title: params.title,
      description: params.description,
    };
    if (params.contentId !== undefined) patch.content_id = params.contentId;
    if (params.targetLanguage !== undefined) patch.target_language = params.targetLanguage;
    if (params.coverImageUrl !== undefined) patch.cover_image_url = params.coverImageUrl;
    const { error } = await supabase.from("feed_posts").update(patch).eq("id", postId);
    if (error) throw error;
    return patch as Partial<FeedPost>;
  },

  async updateModuleAttributes(
    moduleId: string,
    attrs: { difficulty: string; ageGroup: string | null; topics: string[]; workFormat: string[] },
  ) {
    const { error } = await supabase
      .from("modules")
      .update({
        difficulty: attrs.difficulty as "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2",
        age_group: attrs.ageGroup,
        topics: attrs.topics,
        work_format: attrs.workFormat,
      })
      .eq("id", moduleId);
    if (error) throw error;
  },

  async report(postId: string, reporterId: string, reason: string) {
    const { error } = await supabase
      .from("feed_reports")
      .insert({ post_id: postId, reporter_id: reporterId, reason });
    if (error) throw error;
  },

  async delete(postId: string) {
    const { error } = await supabase.from("feed_posts").delete().eq("id", postId);
    if (error) throw error;
  },
};
