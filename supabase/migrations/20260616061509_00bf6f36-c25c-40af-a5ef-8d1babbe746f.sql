
-- 1) Track copy provenance on courses
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS source_course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_by_teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_courses_owner_source ON public.courses(owner_id, source_course_id);

-- 2) Trigger function: on student_assignments insert, ensure student-copy course exists
CREATE OR REPLACE FUNCTION public.handle_student_assignment_copy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  src_course RECORD;
  copy_course_id uuid;
  next_order int;
BEGIN
  IF NEW.module_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Resolve source course via the assigned module
  SELECT c.id, c.name, c.description, c.cover_color, c.language_profile_id
  INTO src_course
  FROM public.courses c
  JOIN public.modules m ON m.course_id = c.id
  WHERE m.id = NEW.module_id
  LIMIT 1;

  IF src_course.id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Reuse existing student copy if any
  SELECT id INTO copy_course_id
  FROM public.courses
  WHERE owner_id = NEW.student_id AND source_course_id = src_course.id
  LIMIT 1;

  IF copy_course_id IS NULL THEN
    SELECT COALESCE(MAX(order_index), -1) + 1 INTO next_order
    FROM public.courses WHERE owner_id = NEW.student_id;

    INSERT INTO public.courses(
      owner_id, name, description, cover_color,
      language_profile_id, source_course_id, assigned_by_teacher_id, order_index
    ) VALUES (
      NEW.student_id,
      src_course.name,
      src_course.description,
      COALESCE(src_course.cover_color, '#6366f1'),
      src_course.language_profile_id,
      src_course.id,
      NEW.teacher_id,
      next_order
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_student_assignment_copy ON public.student_assignments;
CREATE TRIGGER trg_student_assignment_copy
AFTER INSERT ON public.student_assignments
FOR EACH ROW EXECUTE FUNCTION public.handle_student_assignment_copy();

-- 3) Update get_modules_with_stats to include assigned modules, rewriting course_id
CREATE OR REPLACE FUNCTION public.get_modules_with_stats(_user_id uuid)
RETURNS TABLE(
  id uuid, title text, description text, difficulty text,
  target_language text, native_language text, is_public boolean,
  owner_id uuid, course_id uuid, cover_image_url text,
  created_at timestamp with time zone, updated_at timestamp with time zone,
  word_count bigint, lesson_count bigint
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH owned AS (
    SELECT m.id, m.title, m.description, m.difficulty::text AS difficulty,
           m.target_language, m.native_language, m.is_public, m.owner_id,
           m.course_id, m.cover_image_url, m.created_at, m.updated_at
    FROM modules m
    WHERE m.owner_id = _user_id
      AND (_user_id = auth.uid() OR is_supervisor_of(auth.uid(), _user_id))
  ),
  assigned AS (
    SELECT DISTINCT m.id, m.title, m.description, m.difficulty::text AS difficulty,
           m.target_language, m.native_language, m.is_public, m.owner_id,
           -- rewrite course_id to the student-copy course owned by _user_id
           copy.id AS course_id,
           m.cover_image_url, m.created_at, m.updated_at
    FROM modules m
    JOIN student_assignments sa ON sa.module_id = m.id
    LEFT JOIN courses copy
      ON copy.owner_id = _user_id
     AND copy.source_course_id = m.course_id
    WHERE sa.student_id = _user_id
      AND m.owner_id <> _user_id
      AND (_user_id = auth.uid() OR is_supervisor_of(auth.uid(), _user_id))
  ),
  combined AS (
    SELECT * FROM owned
    UNION
    SELECT * FROM assigned
  ),
  word_counts AS (
    SELECT module_id, COUNT(*)::bigint AS cnt
    FROM words WHERE module_id IN (SELECT id FROM combined)
    GROUP BY module_id
  ),
  lesson_counts AS (
    SELECT module_id, COUNT(*)::bigint AS cnt
    FROM lessons WHERE module_id IN (SELECT id FROM combined)
    GROUP BY module_id
  )
  SELECT c.id, c.title, c.description, c.difficulty,
         c.target_language, c.native_language, c.is_public,
         c.owner_id, c.course_id, c.cover_image_url,
         c.created_at, c.updated_at,
         COALESCE(wc.cnt, 0), COALESCE(lc.cnt, 0)
  FROM combined c
  LEFT JOIN word_counts wc ON wc.module_id = c.id
  LEFT JOIN lesson_counts lc ON lc.module_id = c.id
  ORDER BY c.created_at DESC;
$$;

-- 4) Backfill: for existing assignments, create student-copy courses where missing
DO $$
DECLARE r RECORD;
DECLARE next_order int;
DECLARE existing_id uuid;
BEGIN
  FOR r IN
    SELECT DISTINCT sa.student_id, sa.teacher_id, c.id AS course_id, c.name, c.description,
                    c.cover_color, c.language_profile_id
    FROM student_assignments sa
    JOIN modules m ON m.id = sa.module_id
    JOIN courses c ON c.id = m.course_id
  LOOP
    SELECT id INTO existing_id FROM courses
    WHERE owner_id = r.student_id AND source_course_id = r.course_id LIMIT 1;
    IF existing_id IS NULL THEN
      SELECT COALESCE(MAX(order_index), -1) + 1 INTO next_order
      FROM courses WHERE owner_id = r.student_id;
      INSERT INTO courses(owner_id, name, description, cover_color, language_profile_id,
                          source_course_id, assigned_by_teacher_id, order_index)
      VALUES (r.student_id, r.name, r.description, COALESCE(r.cover_color, '#6366f1'),
              r.language_profile_id, r.course_id, r.teacher_id, next_order);
    END IF;
  END LOOP;
END $$;
