
-- RPC: get courses with module counts and total word counts for a user
CREATE OR REPLACE FUNCTION public.get_courses_with_stats(_user_id uuid)
RETURNS TABLE(
  id uuid,
  name text,
  description text,
  cover_color text,
  language_profile_id uuid,
  owner_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  module_count bigint,
  total_words bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.id,
    c.name,
    c.description,
    c.cover_color,
    c.language_profile_id,
    c.owner_id,
    c.created_at,
    c.updated_at,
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
  ORDER BY c.created_at DESC;
$$;

-- RPC: get modules with word/lesson counts for a user
CREATE OR REPLACE FUNCTION public.get_modules_with_stats(_user_id uuid)
RETURNS TABLE(
  id uuid,
  title text,
  description text,
  difficulty text,
  target_language text,
  native_language text,
  is_public boolean,
  owner_id uuid,
  course_id uuid,
  cover_image_url text,
  created_at timestamptz,
  updated_at timestamptz,
  word_count bigint,
  lesson_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id,
    m.title,
    m.description,
    m.difficulty::text,
    m.target_language,
    m.native_language,
    m.is_public,
    m.owner_id,
    m.course_id,
    m.cover_image_url,
    m.created_at,
    m.updated_at,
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
  ORDER BY m.created_at DESC;
$$;
