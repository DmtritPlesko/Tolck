-- Replace LATERAL subqueries with grouped aggregations to fix timeouts

CREATE OR REPLACE FUNCTION public.get_modules_with_stats(_user_id uuid)
 RETURNS TABLE(id uuid, title text, description text, difficulty text, target_language text, native_language text, is_public boolean, owner_id uuid, course_id uuid, cover_image_url text, created_at timestamp with time zone, updated_at timestamp with time zone, word_count bigint, lesson_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH my_modules AS (
    SELECT m.* FROM modules m
    WHERE m.owner_id = _user_id
      AND (_user_id = auth.uid() OR is_supervisor_of(auth.uid(), _user_id))
  ),
  word_counts AS (
    SELECT module_id, COUNT(*)::bigint AS cnt
    FROM words WHERE module_id IN (SELECT id FROM my_modules)
    GROUP BY module_id
  ),
  lesson_counts AS (
    SELECT module_id, COUNT(*)::bigint AS cnt
    FROM lessons WHERE module_id IN (SELECT id FROM my_modules)
    GROUP BY module_id
  )
  SELECT
    m.id, m.title, m.description, m.difficulty::text,
    m.target_language, m.native_language, m.is_public,
    m.owner_id, m.course_id, m.cover_image_url,
    m.created_at, m.updated_at,
    COALESCE(wc.cnt, 0) AS word_count,
    COALESCE(lc.cnt, 0) AS lesson_count
  FROM my_modules m
  LEFT JOIN word_counts wc ON wc.module_id = m.id
  LEFT JOIN lesson_counts lc ON lc.module_id = m.id
  ORDER BY m.created_at DESC;
$function$;

CREATE OR REPLACE FUNCTION public.get_courses_with_stats(_user_id uuid)
 RETURNS TABLE(id uuid, name text, description text, cover_color text, language_profile_id uuid, owner_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, module_count bigint, total_words bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH my_courses AS (
    SELECT c.* FROM courses c
    WHERE c.owner_id = _user_id
      AND (_user_id = auth.uid() OR is_supervisor_of(auth.uid(), _user_id))
  ),
  course_modules AS (
    SELECT course_id, id FROM modules
    WHERE course_id IN (SELECT id FROM my_courses)
  ),
  module_counts AS (
    SELECT course_id, COUNT(*)::bigint AS cnt
    FROM course_modules GROUP BY course_id
  ),
  word_counts AS (
    SELECT cm.course_id, COUNT(w.id)::bigint AS cnt
    FROM course_modules cm
    LEFT JOIN words w ON w.module_id = cm.id
    GROUP BY cm.course_id
  )
  SELECT
    c.id, c.name, c.description, c.cover_color,
    c.language_profile_id, c.owner_id,
    c.created_at, c.updated_at,
    COALESCE(mc.cnt, 0) AS module_count,
    COALESCE(wc.cnt, 0) AS total_words
  FROM my_courses c
  LEFT JOIN module_counts mc ON mc.course_id = c.id
  LEFT JOIN word_counts wc ON wc.course_id = c.id
  ORDER BY c.created_at DESC;
$function$;