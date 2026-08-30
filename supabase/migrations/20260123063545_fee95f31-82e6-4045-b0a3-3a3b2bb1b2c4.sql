-- Add is_public and public_token columns to lessons table for guest access
ALTER TABLE public.lessons
ADD COLUMN is_public boolean NOT NULL DEFAULT false,
ADD COLUMN public_token text UNIQUE;

-- Create index for fast token lookups
CREATE INDEX idx_lessons_public_token ON public.lessons(public_token) WHERE public_token IS NOT NULL;

-- Create RLS policy for public lesson access (unauthenticated users)
CREATE POLICY "Anyone can view public lessons" 
ON public.lessons 
FOR SELECT 
USING (is_public = true);

-- Update lesson_blocks policy to allow viewing blocks of public lessons
CREATE POLICY "Anyone can view blocks of public lessons" 
ON public.lesson_blocks 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM public.lessons l
  WHERE l.id = lesson_blocks.lesson_id AND l.is_public = true
));

-- Update words policy to allow viewing words of public lessons
CREATE POLICY "Anyone can view words of public lessons" 
ON public.words 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM public.lessons l
  WHERE l.id = words.lesson_id AND l.is_public = true
));

-- Create function to get lesson by public token
CREATE OR REPLACE FUNCTION public.get_public_lesson(_token text)
RETURNS TABLE(
  id uuid,
  title text,
  description text,
  module_id uuid,
  module_title text,
  module_cover text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT 
    l.id,
    l.title,
    l.description,
    l.module_id,
    m.title as module_title,
    m.cover_image_url as module_cover
  FROM public.lessons l
  LEFT JOIN public.modules m ON m.id = l.module_id
  WHERE l.public_token = _token
    AND l.is_public = true
  LIMIT 1
$$;