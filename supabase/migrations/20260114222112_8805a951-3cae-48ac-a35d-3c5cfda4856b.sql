-- Create table for lesson activities (attached games/exercises)
CREATE TABLE public.lesson_activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('blaster', 'match_pairs', 'quiz', 'flashcards', 'exercise')),
  title TEXT,
  settings JSONB DEFAULT '{}',
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.lesson_activities ENABLE ROW LEVEL SECURITY;

-- Create policies for lesson activities
CREATE POLICY "Users can view lesson activities through course ownership"
ON public.lesson_activities
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_activities.lesson_id
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Users can create lesson activities for their courses"
ON public.lesson_activities
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_activities.lesson_id
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Users can update their lesson activities"
ON public.lesson_activities
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_activities.lesson_id
    AND c.owner_id = auth.uid()
  )
);

CREATE POLICY "Users can delete their lesson activities"
ON public.lesson_activities
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.lessons l
    JOIN public.courses c ON c.id = l.course_id
    WHERE l.id = lesson_activities.lesson_id
    AND c.owner_id = auth.uid()
  )
);

-- Create index for faster lookups
CREATE INDEX idx_lesson_activities_lesson_id ON public.lesson_activities(lesson_id);