CREATE OR REPLACE FUNCTION public.get_feed_lesson_preview(_post_id uuid, _lesson_id uuid)
RETURNS TABLE(lesson_id uuid, lesson_title text, lesson_description text, module_id uuid, module_cover_image_url text, blocks jsonb, words jsonb)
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

  SELECT p.content_id INTO _module_id
  FROM public.feed_posts p
  WHERE p.id = _post_id AND p.content_type = 'module' AND p.status = 'active';

  IF _module_id IS NULL THEN
    RAISE EXCEPTION 'Feed post not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.lessons l
    WHERE l.id = _lesson_id AND l.module_id = _module_id
  ) THEN
    RAISE EXCEPTION 'Lesson not found in this module';
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    l.title::text,
    l.description::text,
    l.module_id,
    (SELECT m.cover_image_url::text FROM public.modules m WHERE m.id = l.module_id),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', b.id,
        'lesson_id', b.lesson_id,
        'block_type', b.block_type,
        'title', b.title,
        'content', b.content,
        'file_url', b.file_url,
        'file_name', b.file_name,
        'game_type', b.game_type,
        'order_index', b.order_index,
        'settings', b.settings
      ) ORDER BY b.order_index)
      FROM public.lesson_blocks b WHERE b.lesson_id = l.id
    ), '[]'::jsonb),
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', w.id,
        'word', w.word,
        'translation', w.translation,
        'transcription', w.transcription
      ))
      FROM public.lesson_words lw
      JOIN public.words w ON w.id = lw.word_id
      WHERE lw.lesson_id = l.id
    ), '[]'::jsonb)
  FROM public.lessons l
  WHERE l.id = _lesson_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_feed_lesson_preview(uuid, uuid) TO authenticated;