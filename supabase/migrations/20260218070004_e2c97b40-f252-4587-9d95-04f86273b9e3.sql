
-- Fix 1: get_courses_with_stats - add authorization check
CREATE OR REPLACE FUNCTION public.get_courses_with_stats(_user_id uuid)
RETURNS TABLE(
  id uuid, name text, description text, cover_color text, 
  language_profile_id uuid, owner_id uuid, 
  created_at timestamp with time zone, updated_at timestamp with time zone, 
  module_count bigint, total_words bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id, c.name, c.description, c.cover_color,
    c.language_profile_id, c.owner_id,
    c.created_at, c.updated_at,
    COALESCE(ms.module_count, 0) AS module_count,
    COALESCE(ms.total_words, 0) AS total_words
  FROM courses c
  LEFT JOIN LATERAL (
    SELECT
      COUNT(DISTINCT m.id) AS module_count,
      COUNT(w.id) AS total_words
    FROM modules m
    LEFT JOIN words w ON w.module_id = m.id
    WHERE m.course_id = c.id
  ) ms ON true
  WHERE c.owner_id = _user_id
    AND (_user_id = auth.uid() OR is_supervisor_of(auth.uid(), _user_id))
  ORDER BY c.created_at DESC;
$$;

-- Fix 2: get_modules_with_stats - add authorization check
CREATE OR REPLACE FUNCTION public.get_modules_with_stats(_user_id uuid)
RETURNS TABLE(
  id uuid, title text, description text, difficulty text, 
  target_language text, native_language text, is_public boolean, 
  owner_id uuid, course_id uuid, cover_image_url text, 
  created_at timestamp with time zone, updated_at timestamp with time zone, 
  word_count bigint, lesson_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id, m.title, m.description, m.difficulty::text,
    m.target_language, m.native_language, m.is_public,
    m.owner_id, m.course_id, m.cover_image_url,
    m.created_at, m.updated_at,
    COALESCE(wc.cnt, 0) AS word_count,
    COALESCE(lc.cnt, 0) AS lesson_count
  FROM modules m
  LEFT JOIN LATERAL (
    SELECT COUNT(*) AS cnt FROM words w WHERE w.module_id = m.id
  ) wc ON true
  LEFT JOIN LATERAL (
    SELECT COUNT(*) AS cnt FROM lessons l WHERE l.module_id = m.id
  ) lc ON true
  WHERE m.owner_id = _user_id
    AND (_user_id = auth.uid() OR is_supervisor_of(auth.uid(), _user_id))
  ORDER BY m.created_at DESC;
$$;

-- Fix 3: Make lesson-materials bucket private
UPDATE storage.buckets 
SET public = false 
WHERE id = 'lesson-materials';

-- Fix 4: Create rate_limits table for edge function rate limiting
CREATE TABLE IF NOT EXISTS public.rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  function_name text NOT NULL,
  window_start timestamp with time zone NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 1,
  UNIQUE(user_id, function_name)
);

-- Enable RLS on rate_limits
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Only service role should access this table (edge functions use service role key)
-- No user-facing policies needed

-- Create a helper function for rate limiting
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  _user_id uuid,
  _function_name text,
  _max_requests integer,
  _window_seconds integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record RECORD;
  v_now timestamp with time zone := now();
BEGIN
  -- Try to get existing record
  SELECT * INTO v_record
  FROM public.rate_limits
  WHERE user_id = _user_id AND function_name = _function_name;

  IF NOT FOUND THEN
    -- First request, create record
    INSERT INTO public.rate_limits (user_id, function_name, window_start, request_count)
    VALUES (_user_id, _function_name, v_now, 1)
    ON CONFLICT (user_id, function_name) DO UPDATE
    SET request_count = public.rate_limits.request_count + 1;
    RETURN true;
  END IF;

  -- Check if window has expired
  IF v_record.window_start + (_window_seconds || ' seconds')::interval < v_now THEN
    -- Reset window
    UPDATE public.rate_limits
    SET window_start = v_now, request_count = 1
    WHERE user_id = _user_id AND function_name = _function_name;
    RETURN true;
  END IF;

  -- Check if under limit
  IF v_record.request_count < _max_requests THEN
    UPDATE public.rate_limits
    SET request_count = request_count + 1
    WHERE user_id = _user_id AND function_name = _function_name;
    RETURN true;
  END IF;

  -- Rate limit exceeded
  RETURN false;
END;
$$;
