CREATE TABLE public.dish_image_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wikipedia_title text NOT NULL,
  language_code text NOT NULL,
  dish_name text,
  image_url text,
  source text NOT NULL DEFAULT 'wikipedia',
  hits integer NOT NULL DEFAULT 1,
  last_used_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT dish_image_cache_unique UNIQUE (wikipedia_title, language_code)
);

CREATE INDEX dish_image_cache_last_used_idx ON public.dish_image_cache (last_used_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.dish_image_cache TO authenticated;
GRANT ALL ON public.dish_image_cache TO service_role;

ALTER TABLE public.dish_image_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read dish cache"
  ON public.dish_image_cache FOR SELECT
  TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert into dish cache"
  ON public.dish_image_cache FOR INSERT
  TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update dish cache"
  ON public.dish_image_cache FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER dish_image_cache_set_updated_at
  BEFORE UPDATE ON public.dish_image_cache
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();