-- Table for storing invitations sent by teachers/parents
CREATE TABLE public.invitations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  inviter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  relationship_type TEXT NOT NULL DEFAULT 'teacher',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + INTERVAL '7 days'),
  accepted_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- RLS policies for invitations
CREATE POLICY "Inviters can view their invitations"
  ON public.invitations FOR SELECT
  USING (auth.uid() = inviter_id);

CREATE POLICY "Inviters can create invitations"
  ON public.invitations FOR INSERT
  WITH CHECK (auth.uid() = inviter_id);

CREATE POLICY "Anyone can view invitation by token"
  ON public.invitations FOR SELECT
  USING (true);

CREATE POLICY "Inviters can delete their invitations"
  ON public.invitations FOR DELETE
  USING (auth.uid() = inviter_id);

-- Table for student assignments (courses, games, tasks)
CREATE TABLE public.student_assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
  assignment_type TEXT NOT NULL DEFAULT 'course',
  game_type TEXT,
  word_ids UUID[],
  title TEXT NOT NULL,
  description TEXT,
  due_date TIMESTAMP WITH TIME ZONE,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.student_assignments ENABLE ROW LEVEL SECURITY;

-- RLS policies for assignments
CREATE POLICY "Teachers can view their assignments"
  ON public.student_assignments FOR SELECT
  USING (auth.uid() = teacher_id);

CREATE POLICY "Students can view their assignments"
  ON public.student_assignments FOR SELECT
  USING (auth.uid() = student_id);

CREATE POLICY "Teachers can create assignments"
  ON public.student_assignments FOR INSERT
  WITH CHECK (auth.uid() = teacher_id);

CREATE POLICY "Teachers can update assignments"
  ON public.student_assignments FOR UPDATE
  USING (auth.uid() = teacher_id);

CREATE POLICY "Students can update their own assignments"
  ON public.student_assignments FOR UPDATE
  USING (auth.uid() = student_id);

CREATE POLICY "Teachers can delete assignments"
  ON public.student_assignments FOR DELETE
  USING (auth.uid() = teacher_id);

-- Trigger for updated_at
CREATE TRIGGER update_student_assignments_updated_at
  BEFORE UPDATE ON public.student_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();