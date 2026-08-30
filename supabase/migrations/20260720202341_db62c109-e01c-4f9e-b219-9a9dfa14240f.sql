ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS proficiency_level text,
  ADD COLUMN IF NOT EXISTS learning_goals text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS teaching_audience text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS teaching_format text[] NOT NULL DEFAULT '{}';