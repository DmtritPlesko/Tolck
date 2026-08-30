ALTER TABLE public.modules
  ADD COLUMN IF NOT EXISTS language_profile_id uuid REFERENCES public.language_profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS modules_language_profile_id_idx ON public.modules (language_profile_id);

-- Backfill: inherit the profile of the parent course when available
UPDATE public.modules m
SET language_profile_id = c.language_profile_id
FROM public.courses c
WHERE m.course_id = c.id
  AND m.language_profile_id IS NULL
  AND c.language_profile_id IS NOT NULL;

-- Backfill: match by target language code / name when no course link exists
UPDATE public.modules m
SET language_profile_id = lp.id
FROM public.language_profiles lp
WHERE m.language_profile_id IS NULL
  AND (
    lower(m.target_language) = lower(lp.language_code)
    OR lower(m.target_language) = lower(lp.language_name)
  );