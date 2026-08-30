ALTER TABLE public.teacher_games DROP CONSTRAINT IF EXISTS teacher_games_game_type_check;
ALTER TABLE public.teacher_games ADD CONSTRAINT teacher_games_game_type_check CHECK (game_type = ANY (ARRAY['soup'::text,'tictactoe'::text,'plane'::text,'blaster'::text,'puzzle'::text,'match_pairs'::text,'froggy'::text]));

CREATE TABLE IF NOT EXISTS public.froggy_game_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid,
  module_id uuid,
  game_id text,
  total_questions integer NOT NULL DEFAULT 0,
  correct_answers integer NOT NULL DEFAULT 0,
  incorrect_answers integer NOT NULL DEFAULT 0,
  accuracy numeric NOT NULL DEFAULT 0,
  score integer NOT NULL DEFAULT 0,
  duration_seconds integer NOT NULL DEFAULT 0,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  started_at timestamptz,
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.froggy_game_sessions TO authenticated;
GRANT ALL ON public.froggy_game_sessions TO service_role;

ALTER TABLE public.froggy_game_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own froggy sessions"
ON public.froggy_game_sessions FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own froggy sessions"
ON public.froggy_game_sessions FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS froggy_sessions_user_idx ON public.froggy_game_sessions(user_id, created_at DESC);