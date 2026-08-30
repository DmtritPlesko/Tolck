-- Junction table so a word can belong to multiple lessons at once
CREATE TABLE IF NOT EXISTS public.lesson_words (
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  word_id   uuid NOT NULL REFERENCES public.words(id)   ON DELETE CASCADE,
  added_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (lesson_id, word_id)
);

CREATE INDEX IF NOT EXISTS lesson_words_lesson_idx ON public.lesson_words(lesson_id);
CREATE INDEX IF NOT EXISTS lesson_words_word_idx   ON public.lesson_words(word_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_words TO authenticated;
GRANT SELECT ON public.lesson_words TO anon;
GRANT ALL ON public.lesson_words TO service_role;

ALTER TABLE public.lesson_words ENABLE ROW LEVEL SECURITY;

-- Access mirrors lesson access: owner of the module OR assigned student OR public lesson.
CREATE POLICY "lesson_words readable by lesson viewers"
ON public.lesson_words FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    LEFT JOIN public.modules m ON m.id = l.module_id
    WHERE l.id = lesson_words.lesson_id
      AND (
        m.owner_id = auth.uid()
        OR l.is_public = true
        OR EXISTS (
          SELECT 1 FROM public.student_assignments sa
          WHERE sa.student_id = auth.uid()
            AND (sa.lesson_id = l.id OR sa.module_id = m.id)
        )
      )
  )
);

CREATE POLICY "lesson_words writable by lesson owner"
ON public.lesson_words FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    WHERE l.id = lesson_words.lesson_id AND m.owner_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.modules m ON m.id = l.module_id
    WHERE l.id = lesson_words.lesson_id AND m.owner_id = auth.uid()
  )
);

-- Backfill existing single-lesson assignments into the junction table.
INSERT INTO public.lesson_words (lesson_id, word_id)
SELECT lesson_id, id FROM public.words WHERE lesson_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- Keep future writes on words.lesson_id automatically reflected in lesson_words
-- so any legacy code path keeps working without stealing links from siblings.
CREATE OR REPLACE FUNCTION public.sync_word_lesson_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.lesson_id IS NOT NULL THEN
    INSERT INTO public.lesson_words (lesson_id, word_id)
    VALUES (NEW.lesson_id, NEW.id)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS words_sync_lesson_link ON public.words;
CREATE TRIGGER words_sync_lesson_link
AFTER INSERT OR UPDATE OF lesson_id ON public.words
FOR EACH ROW
EXECUTE FUNCTION public.sync_word_lesson_link();