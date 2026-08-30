DROP FUNCTION IF EXISTS public.recommend_feed_modules(text, text, text[], text, integer, numeric);

CREATE OR REPLACE FUNCTION public.recommend_feed_modules(
  _language text,
  _level text DEFAULT NULL::text,
  _topics text[] DEFAULT NULL::text[],
  _age_group text DEFAULT NULL::text,
  _work_formats text[] DEFAULT NULL::text[],
  _limit integer DEFAULT 5,
  _min_score numeric DEFAULT 70
)
RETURNS TABLE(
  post_id uuid, module_id uuid, title text, description text, cover_image_url text,
  target_language text, difficulty text, age_group text, topics text[],
  work_format text[], content_type text, word_count integer, lesson_count integer,
  likes_count integer, copies_count integer, score numeric
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH lvl AS (
    SELECT array['A0','A1','A2','B1','B2','C1','C2'] AS scale
  ),
  ages AS (
    SELECT array['preschool','primary','teens','adults'] AS scale
  ),
  legacy_age AS (
    SELECT CASE
      WHEN _age_group IN ('4-6') THEN 'preschool'
      WHEN _age_group IN ('7-10') THEN 'primary'
      WHEN _age_group IN ('11-14','15-18') THEN 'teens'
      WHEN _age_group IN ('adult') THEN 'adults'
      ELSE _age_group
    END AS code
  ),
  candidates AS (
    SELECT
      p.id AS post_id,
      m.id AS module_id,
      m.title::text AS title,
      m.description::text AS description,
      COALESCE(m.cover_image_url, p.cover_image_url)::text AS cover_image_url,
      m.target_language::text AS target_language,
      m.difficulty::text AS difficulty,
      CASE
        WHEN m.age_group IN ('4-6') THEN 'preschool'
        WHEN m.age_group IN ('7-10') THEN 'primary'
        WHEN m.age_group IN ('11-14','15-18') THEN 'teens'
        WHEN m.age_group IN ('adult') THEN 'adults'
        ELSE m.age_group::text
      END AS age_group,
      COALESCE(m.topics, '{}')::text[] AS topics,
      COALESCE(m.work_format, '{}')::text[] AS work_format,
      m.content_type::text AS content_type,
      (SELECT COUNT(*)::int FROM public.words w WHERE w.module_id = m.id) AS word_count,
      (SELECT COUNT(*)::int FROM public.lessons l WHERE l.module_id = m.id) AS lesson_count,
      p.likes_count,
      p.copies_count,
      m.updated_at
    FROM public.feed_posts p
    JOIN public.modules m ON m.id = p.content_id
    WHERE p.status = 'active'
      AND p.content_type = 'module'
      AND m.owner_id <> COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
      AND m.target_language IS NOT NULL
      AND m.difficulty IS NOT NULL
      AND (
        _topics IS NULL
        OR array_length(_topics, 1) IS NULL
        OR COALESCE(array_length(m.topics, 1), 0) > 0
      )
      AND EXISTS (SELECT 1 FROM public.words w WHERE w.module_id = m.id)
      AND NOT EXISTS (
        SELECT 1 FROM public.modules own
        WHERE own.owner_id = auth.uid()
          AND own.recommended_from_post_id = p.id
      )
  ),
  scored AS (
    SELECT c.*,
      (
        CASE WHEN lower(c.target_language) = lower(_language) THEN 35 ELSE 0 END
        + CASE
            WHEN _level IS NULL THEN 13
            WHEN c.difficulty = _level THEN 22
            WHEN abs(
              COALESCE(array_position((SELECT scale FROM lvl), c.difficulty), 1)
              - COALESCE(array_position((SELECT scale FROM lvl), _level), 1)
            ) = 1 THEN 13
            ELSE 0
          END
        + CASE
            WHEN _topics IS NULL OR array_length(_topics, 1) IS NULL THEN 9
            ELSE round(18 * (
              SELECT COUNT(*)::numeric FROM unnest(c.topics) t WHERE t = ANY(_topics)
            ) / GREATEST(array_length(_topics, 1), 1))
          END
        + CASE
            WHEN (SELECT code FROM legacy_age) IS NULL OR c.age_group IS NULL THEN 5
            WHEN c.age_group = (SELECT code FROM legacy_age) THEN 10
            WHEN abs(
              COALESCE(array_position((SELECT scale FROM ages), c.age_group), 1)
              - COALESCE(array_position((SELECT scale FROM ages), (SELECT code FROM legacy_age)), 1)
            ) = 1 THEN 5
            ELSE 0
          END
        + CASE
            WHEN _work_formats IS NULL
              OR array_length(_work_formats, 1) IS NULL
              OR COALESCE(array_length(c.work_format, 1), 0) = 0
              THEN 5
            WHEN EXISTS (
              SELECT 1 FROM unnest(c.work_format) f WHERE f = ANY(_work_formats)
            ) THEN 10
            ELSE 0
          END
        + LEAST(5, (c.likes_count + c.copies_count * 2) / 10.0)
      )::numeric AS score
    FROM candidates c
  )
  SELECT post_id, module_id, title, description, cover_image_url, target_language,
         difficulty, age_group, topics, work_format, content_type, word_count,
         lesson_count, likes_count, copies_count, score
  FROM scored
  WHERE score >= _min_score
  ORDER BY score DESC, (likes_count + copies_count) DESC, updated_at DESC
  LIMIT GREATEST(_limit, 1);
$function$;

GRANT EXECUTE ON FUNCTION public.recommend_feed_modules(text, text, text[], text, text[], integer, numeric) TO authenticated, anon, service_role;