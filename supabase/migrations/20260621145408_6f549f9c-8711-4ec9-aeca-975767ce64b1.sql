
CREATE TABLE public.user_dictionary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  word_id uuid NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  added_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, word_id)
);
CREATE INDEX idx_user_dictionary_user_id ON public.user_dictionary(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_dictionary TO authenticated;
GRANT ALL ON public.user_dictionary TO service_role;

ALTER TABLE public.user_dictionary ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own dictionary"
  ON public.user_dictionary FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Supervisors view child dictionary"
  ON public.user_dictionary FOR SELECT
  USING (public.is_supervisor_of(auth.uid(), user_id));
