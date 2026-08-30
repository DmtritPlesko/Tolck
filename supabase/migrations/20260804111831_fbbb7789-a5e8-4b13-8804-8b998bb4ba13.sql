CREATE OR REPLACE FUNCTION public.copy_feed_module_to_course(_post_id uuid, _target_course_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_post RECORD;
  v_src_module RECORD;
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

  SELECT * INTO v_src_module FROM public.modules WHERE id = v_post.content_id;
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