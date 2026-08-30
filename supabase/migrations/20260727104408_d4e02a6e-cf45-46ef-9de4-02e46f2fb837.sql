ALTER TABLE public.modules ADD COLUMN IF NOT EXISTS age_group text;

DROP FUNCTION IF EXISTS public.get_feed_posts(text[], integer, integer);

CREATE OR REPLACE FUNCTION public.get_feed_posts(_languages text[] DEFAULT NULL::text[], _limit integer DEFAULT 50, _offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, author_id uuid, content_type text, content_id uuid, title text, description text, target_language text, cover_image_url text, likes_count integer, copies_count integer, created_at timestamp with time zone, author_name text, author_avatar_url text, author_role text, liked_by_me boolean, module_word_count integer, module_lesson_count integer, module_difficulty text, module_topics text[], module_age_group text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    p.id, p.author_id, p.content_type, p.content_id,
    p.title, p.description, p.target_language, p.cover_image_url,
    p.likes_count, p.copies_count, p.created_at,
    pr.display_name AS author_name,
    pr.avatar_url AS author_avatar_url,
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
      ELSE NULL END AS module_difficulty,
    CASE WHEN p.content_type = 'module'
      THEN (SELECT m.topics::text[] FROM public.modules m WHERE m.id = p.content_id)
      ELSE NULL END AS module_topics,
    CASE WHEN p.content_type = 'module'
      THEN (SELECT m.age_group::text FROM public.modules m WHERE m.id = p.content_id)
      ELSE NULL END AS module_age_group
  FROM public.feed_posts p
  LEFT JOIN public.profiles pr ON pr.id = p.author_id
  WHERE p.status = 'active'
    AND (_languages IS NULL OR array_length(_languages, 1) IS NULL OR p.target_language = ANY(_languages))
  ORDER BY p.created_at DESC
  LIMIT _limit OFFSET _offset;
$function$;

DROP FUNCTION IF EXISTS public.get_feed_module_preview(uuid);

CREATE OR REPLACE FUNCTION public.get_feed_module_preview(_post_id uuid)
 RETURNS TABLE(module_id uuid, module_title text, module_description text, module_difficulty text, module_cover_image_url text, module_target_language text, module_word_count integer, module_lesson_count integer, module_topics text[], module_age_group text, lessons jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _module_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT content_id INTO _module_id
  FROM public.feed_posts
  WHERE id = _post_id AND content_type = 'module';

  IF _module_id IS NULL THEN
    RAISE EXCEPTION 'Feed post not found';
  END IF;

  RETURN QUERY
  SELECT
    m.id,
    m.title::text,
    m.description::text,
    m.difficulty::text,
    m.cover_image_url::text,
    m.target_language::text,
    (SELECT COUNT(*)::int FROM public.words w WHERE w.module_id = m.id),
    (SELECT COUNT(*)::int FROM public.lessons l WHERE l.module_id = m.id),
    m.topics::text[],
    m.age_group::text,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', l.id,
        'title', l.title,
        'description', l.description,
        'order_index', l.order_index,
        'word_count', (SELECT COUNT(*)::int FROM public.lesson_words lw WHERE lw.lesson_id = l.id)
      ) ORDER BY l.order_index)
      FROM public.lessons l WHERE l.module_id = m.id
    ), '[]'::jsonb)
  FROM public.modules m
  WHERE m.id = _module_id;
END;
$function$;