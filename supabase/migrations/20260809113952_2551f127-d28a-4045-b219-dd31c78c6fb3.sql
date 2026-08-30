CREATE POLICY "Anyone can view words linked to public lessons"
ON public.words
FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.lesson_words lw
  JOIN public.lessons l ON l.id = lw.lesson_id
  WHERE lw.word_id = words.id AND l.is_public = true
));