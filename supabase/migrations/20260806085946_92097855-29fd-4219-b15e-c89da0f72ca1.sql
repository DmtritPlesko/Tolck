ALTER TYPE difficulty_level ADD VALUE IF NOT EXISTS 'A0' BEFORE 'A1';

ALTER TABLE public.modules
  ADD COLUMN IF NOT EXISTS work_format text[] NOT NULL DEFAULT '{}'::text[];

UPDATE public.modules SET age_group = CASE age_group
  WHEN '4-6' THEN 'preschool'
  WHEN '7-10' THEN 'primary'
  WHEN '11-14' THEN 'teens'
  WHEN '15-18' THEN 'teens'
  WHEN 'adult' THEN 'adults'
  ELSE age_group
END
WHERE age_group IN ('4-6','7-10','11-14','15-18','adult');