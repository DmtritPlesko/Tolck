-- Create course_folders table for organizing courses
CREATE TABLE public.course_folders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  cover_color TEXT DEFAULT '#6366f1',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.course_folders ENABLE ROW LEVEL SECURITY;

-- RLS Policies for folders
CREATE POLICY "Users can view own folders" ON public.course_folders
  FOR SELECT USING (auth.uid() = owner_id);

CREATE POLICY "Users can create folders" ON public.course_folders
  FOR INSERT WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update own folders" ON public.course_folders
  FOR UPDATE USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete own folders" ON public.course_folders
  FOR DELETE USING (auth.uid() = owner_id);

-- Add folder_id to courses table
ALTER TABLE public.courses ADD COLUMN folder_id UUID REFERENCES public.course_folders(id) ON DELETE SET NULL;

-- Create trigger for updated_at
CREATE TRIGGER update_course_folders_updated_at
  BEFORE UPDATE ON public.course_folders
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();