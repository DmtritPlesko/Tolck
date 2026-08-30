-- Create storage bucket for lesson materials
INSERT INTO storage.buckets (id, name, public)
VALUES ('lesson-materials', 'lesson-materials', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for lesson materials
CREATE POLICY "Anyone can view lesson materials"
ON storage.objects FOR SELECT
USING (bucket_id = 'lesson-materials');

CREATE POLICY "Authenticated users can upload lesson materials"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'lesson-materials' AND auth.role() = 'authenticated');

CREATE POLICY "Users can update their own lesson materials"
ON storage.objects FOR UPDATE
USING (bucket_id = 'lesson-materials' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own lesson materials"
ON storage.objects FOR DELETE
USING (bucket_id = 'lesson-materials' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Create lesson_blocks table for all content types
CREATE TABLE public.lesson_blocks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  block_type TEXT NOT NULL CHECK (block_type IN ('text', 'image', 'file', 'video_url', 'game', 'divider')),
  title TEXT,
  content TEXT, -- For text blocks, video URLs, or game settings JSON
  file_url TEXT, -- For uploaded files/images
  file_name TEXT,
  game_type TEXT, -- blaster, match_pairs, quiz, flashcards
  order_index INTEGER NOT NULL DEFAULT 0,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.lesson_blocks ENABLE ROW LEVEL SECURITY;

-- Create index for faster queries
CREATE INDEX idx_lesson_blocks_lesson_id ON public.lesson_blocks(lesson_id);
CREATE INDEX idx_lesson_blocks_order ON public.lesson_blocks(lesson_id, order_index);

-- RLS policies - allow course owners to manage blocks
CREATE POLICY "Course owners can view lesson blocks"
ON public.lesson_blocks FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_blocks.lesson_id
    AND (c.owner_id = auth.uid() OR c.is_public = true)
  )
);

CREATE POLICY "Course owners can insert lesson blocks"
ON public.lesson_blocks FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_blocks.lesson_id
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Course owners can update lesson blocks"
ON public.lesson_blocks FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_blocks.lesson_id
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Course owners can delete lesson blocks"
ON public.lesson_blocks FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_blocks.lesson_id
    AND c.owner_id = auth.uid()
  )
);

-- Trigger for updated_at
CREATE TRIGGER update_lesson_blocks_updated_at
BEFORE UPDATE ON public.lesson_blocks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();