
-- Fix 1: Add public access policy for lesson_activities (matches lesson_blocks pattern)
CREATE POLICY "Anyone can view activities of public lessons"
ON public.lesson_activities
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    WHERE l.id = lesson_activities.lesson_id
    AND l.is_public = true
  )
);

-- Fix 2: Add size constraints on lesson_blocks content and settings
ALTER TABLE public.lesson_blocks
ADD CONSTRAINT content_size_limit
CHECK (content IS NULL OR length(content) <= 50000);

ALTER TABLE public.lesson_blocks
ADD CONSTRAINT settings_size_limit
CHECK (settings IS NULL OR pg_column_size(settings) <= 100000);

-- Fix 3: Add size constraint on lesson_activities settings
ALTER TABLE public.lesson_activities
ADD CONSTRAINT settings_size_limit
CHECK (settings IS NULL OR pg_column_size(settings) <= 100000);

-- Fix 4: Add default-deny policy on rate_limits (RLS enabled but no policies)
CREATE POLICY "Only system can manage rate limits"
ON public.rate_limits
FOR ALL
USING (false);
