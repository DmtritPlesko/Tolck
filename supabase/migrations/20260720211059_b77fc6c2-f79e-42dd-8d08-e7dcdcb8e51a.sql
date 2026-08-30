ALTER TABLE public.modules ADD COLUMN IF NOT EXISTS topics text[] NOT NULL DEFAULT '{}'::text[];
CREATE INDEX IF NOT EXISTS modules_topics_gin ON public.modules USING gin (topics);