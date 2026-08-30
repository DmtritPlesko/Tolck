import { supabase } from "@/integrations/supabase/client";

export type TeacherGameType =
  | "soup"
  | "tictactoe"
  | "plane"
  | "blaster"
  | "puzzle"
  | "match_pairs"
  | "froggy";

export interface TeacherGameItem {
  original: string;      // на изучаемом языке (слово/фраза/предложение)
  translation: string;   // на родном языке
  tags?: string[];
}

export interface TeacherGameContent {
  items: TeacherGameItem[];
  instruction?: string;
}

export interface TeacherGame {
  id: string;
  owner_id: string;
  module_id: string | null;
  course_id: string | null;
  language_profile_id: string | null;
  game_type: TeacherGameType;
  title: string;
  description: string | null;
  content: TeacherGameContent;
  grammar_topic: string | null;
  is_public: boolean;
  public_token: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function generateToken(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(9)))
    .map((b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 12);
}

export const teacherGamesService = {
  async listByModule(moduleId: string): Promise<TeacherGame[]> {
    const { data, error } = await supabase
      .from("teacher_games")
      .select("*")
      .eq("module_id", moduleId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []) as unknown as TeacherGame[];
  },

  async listByCourse(courseId: string): Promise<TeacherGame[]> {
    const { data, error } = await supabase
      .from("teacher_games")
      .select("*")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data || []) as unknown as TeacherGame[];
  },

  async create(params: {
    ownerId: string;
    moduleId?: string | null;
    courseId?: string | null;
    languageProfileId?: string | null;
    gameType: TeacherGameType;
    title: string;
    description?: string | null;
    content: TeacherGameContent;
    grammarTopic?: string | null;
  }): Promise<TeacherGame> {
    const { data, error } = await supabase
      .from("teacher_games")
      .insert({
        owner_id: params.ownerId,
        module_id: params.moduleId ?? null,
        course_id: params.courseId ?? null,
        language_profile_id: params.languageProfileId ?? null,
        game_type: params.gameType,
        title: params.title,
        description: params.description ?? null,
        content: params.content as unknown as never,
        grammar_topic: params.grammarTopic ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return data as unknown as TeacherGame;
  },

  async update(id: string, updates: Partial<TeacherGame>): Promise<void> {
    const patch: Record<string, unknown> = { ...updates };
    if (patch.content) patch.content = patch.content as unknown;
    const { error } = await supabase.from("teacher_games").update(patch).eq("id", id);
    if (error) throw error;
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from("teacher_games").delete().eq("id", id);
    if (error) throw error;
  },

  async setPublic(id: string, isPublic: boolean): Promise<string | null> {
    if (isPublic) {
      // Ensure a token exists
      const { data: current } = await supabase
        .from("teacher_games")
        .select("public_token")
        .eq("id", id)
        .maybeSingle();
      const token = current?.public_token || generateToken();
      const { error } = await supabase
        .from("teacher_games")
        .update({ is_public: true, is_active: true, public_token: token })
        .eq("id", id);
      if (error) throw error;
      return token;
    }
    const { error } = await supabase
      .from("teacher_games")
      .update({ is_public: false })
      .eq("id", id);
    if (error) throw error;
    return null;
  },

  async regenerateToken(id: string): Promise<string> {
    const token = generateToken();
    const { error } = await supabase
      .from("teacher_games")
      .update({ public_token: token })
      .eq("id", id);
    if (error) throw error;
    return token;
  },

  async fetchPublic(token: string) {
    const { data, error } = await supabase.rpc("get_public_teacher_game", { _token: token });
    if (error) throw error;
    return (data && data[0]) || null;
  },

  async cacheExamplesInProfile(languageProfileId: string, items: TeacherGameItem[]): Promise<void> {
    if (!languageProfileId || items.length === 0) return;
    try {
      await supabase.functions.invoke("cache-teacher-examples", {
        body: { languageProfileId, items },
      });
    } catch (err) {
      console.warn("[teacherGames] cache-teacher-examples failed", err);
    }
  },
};
