
REVOKE EXECUTE ON FUNCTION public.check_banned_words(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.toggle_feed_like(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.copy_feed_module_to_course(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.copy_feed_teacher_game(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_feed_posts(text[], integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_banned_words(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_feed_like(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.copy_feed_module_to_course(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.copy_feed_teacher_game(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_feed_posts(text[], integer, integer) TO authenticated;
