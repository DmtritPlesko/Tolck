
ALTER TABLE public.language_profiles
  ADD COLUMN IF NOT EXISTS documentation_level text,
  ADD COLUMN IF NOT EXISTS morphological_profile jsonb,
  ADD COLUMN IF NOT EXISTS phonological_processes jsonb,
  ADD COLUMN IF NOT EXISTS syntactic_profile jsonb,
  ADD COLUMN IF NOT EXISTS generation_risks jsonb,
  ADD COLUMN IF NOT EXISTS generation_mode text DEFAULT 'STANDARD',
  ADD COLUMN IF NOT EXISTS uncertain_areas jsonb;

ALTER TABLE public.language_profiles
  ADD CONSTRAINT language_profiles_documentation_level_check
  CHECK (documentation_level IS NULL OR documentation_level IN ('WELL-DOCUMENTED','MEDIUM','SPARSE','UNKNOWN'));

ALTER TABLE public.language_profiles
  ADD CONSTRAINT language_profiles_generation_mode_check
  CHECK (generation_mode IN ('STANDARD','CONSERVATIVE'));
