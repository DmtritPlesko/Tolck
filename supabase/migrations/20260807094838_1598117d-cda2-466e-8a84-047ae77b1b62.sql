-- 1. Extra modules attached to a feed post
CREATE TABLE public.feed_post_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.feed_posts(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, module_id)
);

CREATE INDEX idx_feed_post_modules_post ON public.feed_post_modules(post_id, order_index);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.feed_post_modules TO authenticated;
GRANT ALL ON public.feed_post_modules TO service_role;

ALTER TABLE public.feed_post_modules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view modules of active posts"
ON public.feed_post_modules FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.feed_posts p WHERE p.id = post_id AND p.status = 'active'));

CREATE POLICY "Authors can attach own modules"
ON public.feed_post_modules FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.feed_posts p WHERE p.id = post_id AND p.author_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.modules m WHERE m.id = module_id AND m.owner_id = auth.uid())
);

CREATE POLICY "Authors can reorder attached modules"
ON public.feed_post_modules FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.feed_posts p WHERE p.id = post_id AND p.author_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.feed_posts p WHERE p.id = post_id AND p.author_id = auth.uid()));

CREATE POLICY "Authors can detach attached modules"
ON public.feed_post_modules FOR DELETE TO authenticated
USING (EXISTS (SELECT 1 FROM public.feed_posts p WHERE p.id = post_id AND p.author_id = auth.uid()));

-- 2. Helper: all module ids of a post (primary + extras), in order
CREATE OR REPLACE FUNCTION public.feed_post_module_ids(_post_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.content_id FROM public.feed_posts p
   WHERE p.id = _post_id AND p.content_type = 'module'
  UNION
  SELECT fpm.module_id FROM public.feed_post_modules fpm WHERE fpm.post_id = _post_id;
$$;

GRANT EXECUTE ON FUNCTION public.feed_post_module_ids(uuid) TO authenticated, service_role;

-- 3. Feed listing now exposes every module of a post
DROP FUNCTION IF EXISTS public.get_feed_posts(text[], integer, integer);
CREATE FUNCTION public.get_feed_posts(_languages text[] DEFAULT NULL::text[], _limit integer DEFAULT 50, _offset integer DEFAULT 0)
RETURNS TABLE(id uuid, author_id uuid, content_type text, content_id uuid, title text, description text, target_language text, cover_image_url text, likes_count integer, copies_count integer, created_at timestamp with time zone, author_name text, author_avatar_url text, author_role text, liked_by_me boolean, module_word_count integer, module_lesson_count integer, module_difficulty text, module_topics text[], module_age_group text, post_modules jsonb)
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
      ELSE NULL END AS module_age_group,
    CASE WHEN p.content_type = 'module' THEN COALESCE((
      SELECT jsonb_agg(x.item ORDER BY x.ord, x.title)
      FROM (
        SELECT
          0 AS ord,
          m.title::text AS title,
          jsonb_build_object(
            'module_id', m.id,
            'title', m.title,
            'cover_image_url', m.cover_image_url,
            'target_language', m.target_language,
            'difficulty', m.difficulty::text,
            'topics', m.topics,
            'age_group', m.age_group,
            'word_count', (SELECT COUNT(*)::int FROM public.words w WHERE w.module_id = m.id),
            'lesson_count', (SELECT COUNT(*)::int FROM public.lessons l WHERE l.module_id = m.id)
          ) AS item
        FROM public.modules m WHERE m.id = p.content_id
        UNION ALL
        SELECT
          fpm.order_index + 1 AS ord,
          m.title::text AS title,
          jsonb_build_object(
            'module_id', m.id,
            'title', m.title,
            'cover_image_url', m.cover_image_url,
            'target_language', m.target_language,
            'difficulty', m.difficulty::text,
            'topics', m.topics,
            'age_group', m.age_group,
            'word_count', (SELECT COUNT(*)::int FROM public.words w WHERE w.module_id = m.id),
            'lesson_count', (SELECT COUNT(*)::int FROM public.lessons l WHERE l.module_id = m.id)
          ) AS item
        FROM public.feed_post_modules fpm
        JOIN public.modules m ON m.id = fpm.module_id
        WHERE fpm.post_id = p.id AND m.id <> p.content_id
      ) x
    ), '[]'::jsonb) ELSE '[]'::jsonb END AS post_modules
  FROM public.feed_posts p
  LEFT JOIN public.profiles pr ON pr.id = p.author_id
  WHERE p.status = 'active'
    AND (_languages IS NULL OR array_length(_languages, 1) IS NULL OR p.target_language = ANY(_languages))
  ORDER BY p.created_at DESC
  LIMIT _limit OFFSET _offset;
$function$;

GRANT EXECUTE ON FUNCTION public.get_feed_posts(text[], integer, integer) TO authenticated, anon, service_role;

-- 4. Module preview for any module of the post
DROP FUNCTION IF EXISTS public.get_feed_module_preview(uuid);
CREATE FUNCTION public.get_feed_module_preview(_post_id uuid, _module_id uuid DEFAULT NULL::uuid)
RETURNS TABLE(module_id uuid, module_title text, module_description text, module_difficulty text, module_cover_image_url text, module_target_language text, module_word_count integer, module_lesson_count integer, module_topics text[], module_age_group text, lessons jsonb)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_module_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF _module_id IS NOT NULL THEN
    SELECT mid INTO v_module_id FROM public.feed_post_module_ids(_post_id) mid WHERE mid = _module_id;
  ELSE
    SELECT content_id INTO v_module_id FROM public.feed_posts
     WHERE id = _post_id AND content_type = 'module';
  END IF;

  IF v_module_id IS NULL THEN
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
  WHERE m.id = v_module_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_feed_module_preview(uuid, uuid) TO authenticated, service_role;

-- 5. Lesson preview: allow lessons of any module of the post
CREATE OR REPLACE FUNCTION public.get_feed_lesson_preview(_post_id uuid, _lesson_id uuid)
RETURNS TABLE(lesson_id uuid, lesson_title text, lesson_description text, module_id uuid, module_cover_image_url text, blocks jsonb, words jsonb)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.feed_posts p
    WHERE p.id = _post_id AND p.content_type = 'module' AND p.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Feed post not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.lessons l
    WHERE l.id = _lesson_id
      AND l.module_id IN (SELECT mid FROM public.feed_post_module_ids(_post_id) mid)
  ) THEN
    RAISE EXCEPTION 'Lesson not found in this post';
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

-- 6. Copying: allow copying a specific module of the post
DROP FUNCTION IF EXISTS public.copy_feed_module_to_course(uuid, uuid);
CREATE FUNCTION public.copy_feed_module_to_course(_post_id uuid, _target_course_id uuid DEFAULT NULL::uuid, _module_id uuid DEFAULT NULL::uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_post RECORD;
  v_src_module RECORD;
  v_src_module_id uuid;
  v_new_module_id uuid;
  v_target_course_id uuid := _target_course_id;
  v_src_profile_id uuid;
  v_word RECORD;
  v_lesson RECORD;
  v_new_lesson_id uuid;
  v_next_order integer;
  v_word_map jsonb := '{}'::jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_post FROM public.feed_posts WHERE id = _post_id AND status = 'active';
  IF NOT FOUND OR v_post.content_type <> 'module' THEN
    RAISE EXCEPTION 'Post not found or wrong type';
  END IF;

  IF _module_id IS NOT NULL THEN
    SELECT mid INTO v_src_module_id FROM public.feed_post_module_ids(_post_id) mid WHERE mid = _module_id;
    IF v_src_module_id IS NULL THEN RAISE EXCEPTION 'Module is not part of this post'; END IF;
  ELSE
    v_src_module_id := v_post.content_id;
  END IF;

  SELECT * INTO v_src_module FROM public.modules WHERE id = v_src_module_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Source module missing'; END IF;

  SELECT c.language_profile_id INTO v_src_profile_id
  FROM public.courses c WHERE c.id = v_src_module.course_id;

  IF v_target_course_id IS NULL THEN
    SELECT COALESCE(MAX(order_index), -1) + 1 INTO v_next_order FROM public.courses WHERE owner_id = v_uid;
    INSERT INTO public.courses(owner_id, name, description, cover_color, language_profile_id, order_index)
    VALUES (v_uid, v_src_module.target_language, 'Из ленты', '#6366f1', v_src_profile_id, v_next_order)
    RETURNING id INTO v_target_course_id;
  ELSE
    IF NOT EXISTS(SELECT 1 FROM public.courses WHERE id = v_target_course_id AND owner_id = v_uid) THEN
      RAISE EXCEPTION 'Target course not owned by user';
    END IF;
  END IF;

  INSERT INTO public.modules(
    title, description, difficulty, target_language, native_language,
    is_public, owner_id, course_id, cover_image_url, topics, age_group, content_type
  ) VALUES (
    v_src_module.title, v_src_module.description, v_src_module.difficulty,
    v_src_module.target_language, v_src_module.native_language,
    false, v_uid, v_target_course_id, v_src_module.cover_image_url,
    v_src_module.topics, v_src_module.age_group, v_src_module.content_type
  )
  RETURNING id INTO v_new_module_id;

  FOR v_word IN SELECT * FROM public.words WHERE module_id = v_src_module.id LOOP
    DECLARE new_word_id uuid;
    BEGIN
      INSERT INTO public.words(
        module_id, lesson_id, word, translation, transcription,
        example_sentence, example_translation, audio_url, image_url, difficulty
      ) VALUES (
        v_new_module_id, NULL, v_word.word, v_word.translation, v_word.transcription,
        v_word.example_sentence, v_word.example_translation, v_word.audio_url, v_word.image_url, v_word.difficulty
      )
      RETURNING id INTO new_word_id;
      v_word_map := v_word_map || jsonb_build_object(v_word.id::text, new_word_id::text);
    END;
  END LOOP;

  FOR v_lesson IN SELECT * FROM public.lessons WHERE module_id = v_src_module.id ORDER BY order_index LOOP
    INSERT INTO public.lessons(module_id, title, description, order_index)
    VALUES (v_new_module_id, v_lesson.title, v_lesson.description, v_lesson.order_index)
    RETURNING id INTO v_new_lesson_id;

    INSERT INTO public.lesson_blocks(lesson_id, block_type, title, content, file_url, file_name, game_type, order_index, settings)
    SELECT v_new_lesson_id, block_type, title, content, file_url, file_name, game_type, order_index, settings
    FROM public.lesson_blocks WHERE lesson_id = v_lesson.id;

    INSERT INTO public.lesson_activities(lesson_id, activity_type, title, settings, order_index)
    SELECT v_new_lesson_id, activity_type, title, settings, order_index
    FROM public.lesson_activities WHERE lesson_id = v_lesson.id;

    INSERT INTO public.lesson_words(lesson_id, word_id)
    SELECT v_new_lesson_id, (v_word_map ->> lw.word_id::text)::uuid
    FROM public.lesson_words lw
    WHERE lw.lesson_id = v_lesson.id
      AND v_word_map ? lw.word_id::text;
  END LOOP;

  UPDATE public.feed_posts SET copies_count = copies_count + 1 WHERE id = _post_id;

  RETURN v_new_module_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.copy_feed_module_to_course(uuid, uuid, uuid) TO authenticated, service_role;