-- Drop existing constraint and recreate with ON DELETE SET NULL
ALTER TABLE public.words 
DROP CONSTRAINT IF EXISTS words_lesson_id_fkey;

ALTER TABLE public.words 
ADD CONSTRAINT words_lesson_id_fkey 
FOREIGN KEY (lesson_id) 
REFERENCES public.lessons(id) 
ON DELETE SET NULL;