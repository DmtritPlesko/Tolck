
-- 1. teacher_games table
CREATE TABLE public.teacher_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.modules(id) ON DELETE SET NULL,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  language_profile_id uuid REFERENCES public.language_profiles(id) ON DELETE SET NULL,
  game_type text NOT NULL CHECK (game_type IN ('soup','tictactoe','plane','blaster','puzzle','match_pairs')),
  title text NOT NULL,
  description text,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  grammar_topic text,
  is_public boolean NOT NULL DEFAULT false,
  public_token text UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_games TO authenticated;
GRANT ALL ON public.teacher_games TO service_role;

ALTER TABLE public.teacher_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage own teacher_games"
  ON public.teacher_games FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Supervisors read teacher_games of their children"
  ON public.teacher_games FOR SELECT
  USING (public.is_supervisor_of(auth.uid(), owner_id));

CREATE INDEX idx_teacher_games_owner ON public.teacher_games(owner_id);
CREATE INDEX idx_teacher_games_module ON public.teacher_games(module_id);
CREATE INDEX idx_teacher_games_course ON public.teacher_games(course_id);
CREATE INDEX idx_teacher_games_token ON public.teacher_games(public_token) WHERE public_token IS NOT NULL;

CREATE TRIGGER trg_teacher_games_updated
  BEFORE UPDATE ON public.teacher_games
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 2. Public accessor for guest play
CREATE OR REPLACE FUNCTION public.get_public_teacher_game(_token text)
RETURNS TABLE (
  id uuid,
  game_type text,
  title text,
  description text,
  content jsonb,
  grammar_topic text,
  module_id uuid,
  module_title text,
  language_profile_id uuid
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tg.id, tg.game_type, tg.title, tg.description, tg.content, tg.grammar_topic,
         tg.module_id, m.title AS module_title, tg.language_profile_id
  FROM public.teacher_games tg
  LEFT JOIN public.modules m ON m.id = tg.module_id
  WHERE tg.public_token = _token
    AND tg.is_active = true
    AND tg.is_public = true
  LIMIT 1
$$;

GRANT EXECUTE ON FUNCTION public.get_public_teacher_game(text) TO anon, authenticated;

-- 3. teacher_examples on language_profiles (jsonb array of {original, translation, tags?, source_game_id?})
ALTER TABLE public.language_profiles
  ADD COLUMN IF NOT EXISTS teacher_examples jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.language_profiles.teacher_examples IS
  'Bank of teacher-provided sentences used as few-shot examples for AI generation. Capped in application code.';
