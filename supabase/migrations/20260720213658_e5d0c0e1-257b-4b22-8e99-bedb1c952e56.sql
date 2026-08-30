
DROP FUNCTION IF EXISTS public.get_feed_posts(text[], integer, integer);

CREATE OR REPLACE FUNCTION public.get_feed_posts(
  _languages text[] DEFAULT NULL,
  _limit integer DEFAULT 50,
  _offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  author_id uuid,
  content_type text,
  content_id uuid,
  title text,
  description text,
  target_language text,
  cover_image_url text,
  likes_count integer,
  copies_count integer,
  created_at timestamptz,
  author_name text,
  author_avatar_url text,
  author_role text,
  liked_by_me boolean,
  module_word_count integer,
  module_lesson_count integer,
  module_difficulty text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    p.id, p.author_id, p.content_type, p.content_id,
    p.title, p.description, p.target_language, p.cover_image_url,
    p.likes_count, p.copies_count, p.created_at,
    pr.display_name AS author_name,
    pr.avatar_url AS author_avatar_url,
    -- Prefer teacher > parent > student (only one badge)
    (
      SELECT CASE
        WHEN bool_or(role = 'teacher') THEN 'teacher'
        WHEN bool_or(role = 'parent')  THEN 'parent'
        WHEN bool_or(role = 'student') THEN 'student'
        ELSE NULL
      END
      FROM public.user_roles ur
      WHERE ur.user_id = p.author_id
    ) AS author_role,
    EXISTS(SELECT 1 FROM public.feed_likes fl WHERE fl.post_id = p.id AND fl.user_id = auth.uid()) AS liked_by_me,
    CASE WHEN p.content_type = 'module'
      THEN (SELECT COUNT(*)::int FROM public.words w WHERE w.module_id = p.content_id)
      ELSE NULL END AS module_word_count,
    CASE WHEN p.content_type = 'module'
      THEN (SELECT COUNT(*)::int FROM public.lessons l WHERE l.module_id = p.content_id)
      ELSE NULL END AS module_lesson_count,
    CASE WHEN p.content_type = 'module'
      THEN (SELECT m.difficulty::text FROM public.modules m WHERE m.id = p.content_id)
      ELSE NULL END AS module_difficulty
  FROM public.feed_posts p
  LEFT JOIN public.profiles pr ON pr.id = p.author_id
  WHERE p.status = 'active'
    AND (_languages IS NULL OR array_length(_languages, 1) IS NULL OR p.target_language = ANY(_languages))
  ORDER BY p.created_at DESC
  LIMIT _limit OFFSET _offset;
$$;

REVOKE ALL ON FUNCTION public.get_feed_posts(text[], integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_feed_posts(text[], integer, integer) TO authenticated, service_role;
