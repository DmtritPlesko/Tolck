
-- ============ FEED POSTS ============
CREATE TABLE public.feed_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content_type text NOT NULL CHECK (content_type IN ('module','course','lesson','teacher_game')),
  content_id uuid NOT NULL,
  title text NOT NULL,
  description text,
  target_language text,
  cover_image_url text,
  likes_count integer NOT NULL DEFAULT 0,
  copies_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','hidden','removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_feed_posts_language ON public.feed_posts(target_language) WHERE status = 'active';
CREATE INDEX idx_feed_posts_created ON public.feed_posts(created_at DESC) WHERE status = 'active';
CREATE INDEX idx_feed_posts_author ON public.feed_posts(author_id);
CREATE INDEX idx_feed_posts_content ON public.feed_posts(content_type, content_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.feed_posts TO authenticated;
GRANT ALL ON public.feed_posts TO service_role;
ALTER TABLE public.feed_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone signed in can view active posts" ON public.feed_posts
  FOR SELECT TO authenticated
  USING (status = 'active' OR author_id = auth.uid() OR has_role(auth.uid(), 'moderator'));

CREATE POLICY "Authors can insert their own posts" ON public.feed_posts
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Authors can update their own posts" ON public.feed_posts
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid() OR has_role(auth.uid(), 'moderator'))
  WITH CHECK (author_id = auth.uid() OR has_role(auth.uid(), 'moderator'));

CREATE POLICY "Authors and moderators can delete posts" ON public.feed_posts
  FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR has_role(auth.uid(), 'moderator'));

CREATE TRIGGER trg_feed_posts_updated_at BEFORE UPDATE ON public.feed_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- ============ FEED LIKES ============
CREATE TABLE public.feed_likes (
  post_id uuid NOT NULL REFERENCES public.feed_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX idx_feed_likes_user ON public.feed_likes(user_id);

GRANT SELECT, INSERT, DELETE ON public.feed_likes TO authenticated;
GRANT ALL ON public.feed_likes TO service_role;
ALTER TABLE public.feed_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own likes" ON public.feed_likes
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Signed-in users can view likes" ON public.feed_likes
  FOR SELECT TO authenticated USING (true);

-- ============ FEED REPORTS ============
CREATE TABLE public.feed_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.feed_posts(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_feed_reports_post ON public.feed_reports(post_id);

GRANT SELECT, INSERT ON public.feed_reports TO authenticated;
GRANT ALL ON public.feed_reports TO service_role;
ALTER TABLE public.feed_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create reports" ON public.feed_reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "Reporters and moderators can view" ON public.feed_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR has_role(auth.uid(), 'moderator'));

-- ============ BANNED WORDS ============
CREATE TABLE public.banned_words (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  word text NOT NULL UNIQUE,
  language text,
  severity text NOT NULL DEFAULT 'block' CHECK (severity IN ('block','warn')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.banned_words TO authenticated;
GRANT ALL ON public.banned_words TO service_role;
ALTER TABLE public.banned_words ENABLE ROW LEVEL SECURITY;

CREATE POLICY "All signed users can read banned words" ON public.banned_words
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Only moderators manage banned words" ON public.banned_words
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'moderator'))
  WITH CHECK (has_role(auth.uid(), 'moderator'));

-- Seed a starter list (Russian + English)
INSERT INTO public.banned_words (word, severity) VALUES
  ('хуй','block'),('пизда','block'),('ебать','block'),('блядь','block'),('сука','block'),
  ('мудак','block'),('гандон','block'),('пидор','block'),('нигер','block'),
  ('fuck','block'),('shit','block'),('bitch','block'),('cunt','block'),('nigger','block'),('faggot','block'),
  ('порно','block'),('porn','block'),('нацист','block'),('nazi','block'),('killyourself','block')
ON CONFLICT (word) DO NOTHING;

-- ============ HELPER: check banned words ============
CREATE OR REPLACE FUNCTION public.check_banned_words(_text text)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hits text[] := ARRAY[]::text[];
  bw RECORD;
  needle text;
BEGIN
  IF _text IS NULL OR length(trim(_text)) = 0 THEN
    RETURN hits;
  END IF;
  FOR bw IN SELECT word FROM public.banned_words LOOP
    needle := lower(bw.word);
    IF position(needle IN lower(_text)) > 0 THEN
      hits := array_append(hits, bw.word);
    END IF;
  END LOOP;
  RETURN hits;
END;
$$;

-- ============ TOGGLE LIKE ============
CREATE OR REPLACE FUNCTION public.toggle_feed_like(_post_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_exists boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT EXISTS(SELECT 1 FROM public.feed_likes WHERE post_id = _post_id AND user_id = v_uid) INTO v_exists;
  IF v_exists THEN
    DELETE FROM public.feed_likes WHERE post_id = _post_id AND user_id = v_uid;
    UPDATE public.feed_posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = _post_id;
    RETURN false;
  ELSE
    INSERT INTO public.feed_likes(post_id, user_id) VALUES(_post_id, v_uid);
    UPDATE public.feed_posts SET likes_count = likes_count + 1 WHERE id = _post_id;
    RETURN true;
  END IF;
END;
$$;

-- ============ COPY MODULE ============
CREATE OR REPLACE FUNCTION public.copy_feed_module_to_course(_post_id uuid, _target_course_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_post RECORD;
  v_src_module RECORD;
  v_new_module_id uuid;
  v_target_course_id uuid := _target_course_id;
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

  SELECT * INTO v_src_module FROM public.modules WHERE id = v_post.content_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Source module missing'; END IF;

  -- Create target course if not provided
  IF v_target_course_id IS NULL THEN
    SELECT COALESCE(MAX(order_index), -1) + 1 INTO v_next_order FROM public.courses WHERE owner_id = v_uid;
    INSERT INTO public.courses(owner_id, name, description, cover_color, language_profile_id, order_index)
    VALUES (v_uid, v_src_module.target_language, 'Из ленты', '#6366f1', v_src_module.language_profile_id, v_next_order)
    RETURNING id INTO v_target_course_id;
  ELSE
    -- Verify ownership
    IF NOT EXISTS(SELECT 1 FROM public.courses WHERE id = v_target_course_id AND owner_id = v_uid) THEN
      RAISE EXCEPTION 'Target course not owned by user';
    END IF;
  END IF;

  -- Clone module
  INSERT INTO public.modules(
    title, description, difficulty, target_language, native_language,
    is_public, owner_id, course_id, cover_image_url, language_profile_id, topics
  ) VALUES (
    v_src_module.title, v_src_module.description, v_src_module.difficulty,
    v_src_module.target_language, v_src_module.native_language,
    false, v_uid, v_target_course_id, v_src_module.cover_image_url,
    v_src_module.language_profile_id, v_src_module.topics
  )
  RETURNING id INTO v_new_module_id;

  -- Clone module-level words (no lesson yet) and build id map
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

  -- Clone lessons (and their blocks/activities/word links)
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

    -- Re-link lesson_words via the copy of each word
    INSERT INTO public.lesson_words(lesson_id, word_id)
    SELECT v_new_lesson_id, (v_word_map ->> lw.word_id::text)::uuid
    FROM public.lesson_words lw
    WHERE lw.lesson_id = v_lesson.id
      AND v_word_map ? lw.word_id::text;
  END LOOP;

  UPDATE public.feed_posts SET copies_count = copies_count + 1 WHERE id = _post_id;

  RETURN v_new_module_id;
END;
$$;

-- ============ COPY TEACHER GAME ============
CREATE OR REPLACE FUNCTION public.copy_feed_teacher_game(_post_id uuid, _target_module_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_post RECORD;
  v_src RECORD;
  v_new_id uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_post FROM public.feed_posts WHERE id = _post_id AND status = 'active';
  IF NOT FOUND OR v_post.content_type <> 'teacher_game' THEN
    RAISE EXCEPTION 'Post not found or wrong type';
  END IF;
  SELECT * INTO v_src FROM public.teacher_games WHERE id = v_post.content_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Source game missing'; END IF;

  IF _target_module_id IS NOT NULL AND NOT EXISTS(
    SELECT 1 FROM public.modules WHERE id = _target_module_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Target module not owned by user';
  END IF;

  INSERT INTO public.teacher_games(
    owner_id, module_id, course_id, language_profile_id, game_type,
    title, description, content, grammar_topic, is_public, is_active
  ) VALUES (
    v_uid, _target_module_id, NULL, v_src.language_profile_id, v_src.game_type,
    v_src.title, v_src.description, v_src.content, v_src.grammar_topic, false, true
  )
  RETURNING id INTO v_new_id;

  UPDATE public.feed_posts SET copies_count = copies_count + 1 WHERE id = _post_id;
  RETURN v_new_id;
END;
$$;

-- ============ FEED LIST RPC (with author info & liked flag) ============
CREATE OR REPLACE FUNCTION public.get_feed_posts(_languages text[] DEFAULT NULL, _limit integer DEFAULT 50, _offset integer DEFAULT 0)
RETURNS TABLE(
  id uuid, author_id uuid, content_type text, content_id uuid,
  title text, description text, target_language text, cover_image_url text,
  likes_count integer, copies_count integer, created_at timestamptz,
  author_name text, author_avatar_url text, liked_by_me boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id, p.author_id, p.content_type, p.content_id,
    p.title, p.description, p.target_language, p.cover_image_url,
    p.likes_count, p.copies_count, p.created_at,
    pr.display_name AS author_name,
    pr.avatar_url AS author_avatar_url,
    EXISTS(SELECT 1 FROM public.feed_likes fl WHERE fl.post_id = p.id AND fl.user_id = auth.uid()) AS liked_by_me
  FROM public.feed_posts p
  LEFT JOIN public.profiles pr ON pr.id = p.author_id
  WHERE p.status = 'active'
    AND (_languages IS NULL OR array_length(_languages, 1) IS NULL OR p.target_language = ANY(_languages))
  ORDER BY p.created_at DESC
  LIMIT _limit OFFSET _offset;
$$;
