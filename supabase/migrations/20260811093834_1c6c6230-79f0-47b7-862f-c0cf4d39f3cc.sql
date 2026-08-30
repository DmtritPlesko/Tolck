CREATE TABLE public.exercise_content_cache (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cache_key text NOT NULL UNIQUE,
  exercise_type text NOT NULL,
  target_language text,
  learner_level text,
  topic text,
  language_profile_id uuid REFERENCES public.language_profiles(id) ON DELETE SET NULL,
  word_signature text NOT NULL,
  settings jsonb NOT NULL,
  corrections_applied integer NOT NULL DEFAULT 0,
  hits integer NOT NULL DEFAULT 0,
  last_used_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_exercise_content_cache_lookup
  ON public.exercise_content_cache (exercise_type, target_language, learner_level, word_signature);

GRANT ALL ON public.exercise_content_cache TO service_role;

ALTER TABLE public.exercise_content_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Moderators can read exercise cache"
  ON public.exercise_content_cache FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'moderator'));

CREATE TRIGGER update_exercise_content_cache_updated_at
  BEFORE UPDATE ON public.exercise_content_cache
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();