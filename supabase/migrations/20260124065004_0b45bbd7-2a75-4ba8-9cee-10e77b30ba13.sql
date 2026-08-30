-- Add game sharing columns to lessons table (for games within lessons)
-- And create a separate table for standalone game sharing

-- Create shared_games table for standalone game links
CREATE TABLE public.shared_games (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL, -- 'blaster', 'match_pairs', 'plane', 'quiz'
  public_token TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE public.shared_games ENABLE ROW LEVEL SECURITY;

-- Policies for shared_games
CREATE POLICY "Anyone can view active shared games" 
ON public.shared_games 
FOR SELECT 
USING (is_active = true);

CREATE POLICY "Creators can manage their shared games" 
ON public.shared_games 
FOR ALL 
USING (auth.uid() = created_by);

-- Create RPC to get public game data
CREATE OR REPLACE FUNCTION public.get_public_game(_token text)
RETURNS TABLE(
  id uuid, 
  lesson_id uuid, 
  game_type text, 
  lesson_title text,
  module_id uuid,
  module_title text
) 
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    sg.id,
    sg.lesson_id,
    sg.game_type,
    l.title as lesson_title,
    l.module_id,
    m.title as module_title
  FROM public.shared_games sg
  LEFT JOIN public.lessons l ON l.id = sg.lesson_id
  LEFT JOIN public.modules m ON m.id = l.module_id
  WHERE sg.public_token = _token
    AND sg.is_active = true
  LIMIT 1
$$;