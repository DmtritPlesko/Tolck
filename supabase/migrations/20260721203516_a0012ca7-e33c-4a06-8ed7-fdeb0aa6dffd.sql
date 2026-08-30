CREATE OR REPLACE FUNCTION public.get_feed_module_preview(_post_id uuid)
RETURNS TABLE(
  module_id uuid,
  module_title text,
  module_description text,
  module_difficulty text,
  module_cover_image_url text,
  module_target_language text,
  module_word_count integer,
  module_lesson_count integer,
  lessons jsonb
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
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
    m.title,
    m.description,
    m.difficulty,
    m.cover_image_url,
    m.target_language,
    (SELECT COUNT(*)::int FROM public.words w WHERE w.module_id = m.id),
    (SELECT COUNT(*)::int FROM public.lessons l WHERE l.module_id = m.id),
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
$$;

REVOKE ALL ON FUNCTION public.get_feed_module_preview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_feed_module_preview(uuid) TO authenticated, service_role;