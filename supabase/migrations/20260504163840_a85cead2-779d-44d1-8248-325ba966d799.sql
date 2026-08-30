ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS order_index integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_courses_owner_order ON public.courses(owner_id, order_index);

WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY owner_id ORDER BY created_at) - 1 AS rn
  FROM public.courses
)
UPDATE public.courses c SET order_index = r.rn FROM ranked r WHERE c.id = r.id;

DROP FUNCTION IF EXISTS public.get_courses_with_stats(uuid);

CREATE OR REPLACE FUNCTION public.get_courses_with_stats(_user_id uuid)
 RETURNS TABLE(id uuid, name text, description text, cover_color text, language_profile_id uuid, owner_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, order_index integer, module_count bigint, total_words bigint)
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
    c.created_at, c.updated_at, c.order_index,
    COALESCE(mc.cnt, 0) AS module_count,
    COALESCE(wc.cnt, 0) AS total_words
  FROM my_courses c
  LEFT JOIN module_counts mc ON mc.course_id = c.id
  LEFT JOIN word_counts wc ON wc.course_id = c.id
  ORDER BY c.order_index ASC, c.created_at ASC;
$function$;