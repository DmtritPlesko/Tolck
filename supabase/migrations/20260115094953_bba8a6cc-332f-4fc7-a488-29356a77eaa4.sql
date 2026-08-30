-- =============================================================
-- MIGRATION: Rename course_folders → courses, courses → modules
-- =============================================================

-- Step 1: Create new modules table (copy of current courses structure)
CREATE TABLE public.modules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  course_id UUID, -- Will reference new courses table
  cover_image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  description TEXT,
  difficulty public.difficulty_level,
  is_public BOOLEAN NOT NULL DEFAULT false,
  native_language TEXT NOT NULL DEFAULT 'ru',
  owner_id UUID NOT NULL,
  target_language TEXT NOT NULL DEFAULT 'unknown',
  title TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Step 2: Migrate data from courses to modules
INSERT INTO public.modules (id, course_id, cover_image_url, created_at, description, difficulty, is_public, native_language, owner_id, target_language, title, updated_at)
SELECT id, folder_id, cover_image_url, created_at, description, difficulty, is_public, native_language, owner_id, target_language, title, updated_at
FROM public.courses;

-- Step 3: Update words table to reference modules instead of courses
ALTER TABLE public.words RENAME COLUMN course_id TO module_id;

-- Step 4: Update lessons table to reference modules instead of courses
ALTER TABLE public.lessons RENAME COLUMN course_id TO module_id;

-- Step 5: Update student_assignments table (has course_id column)
ALTER TABLE public.student_assignments RENAME COLUMN course_id TO module_id;

-- Step 6: Create new courses table (from course_folders with language_profile)
CREATE TABLE public.courses_new (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  cover_color TEXT DEFAULT '#6366f1',
  language_profile_id UUID REFERENCES public.language_profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Step 7: Migrate data from course_folders to courses_new
INSERT INTO public.courses_new (id, owner_id, name, description, cover_color, created_at, updated_at)
SELECT id, owner_id, name, description, cover_color, created_at, updated_at
FROM public.course_folders;

-- Step 8: Add foreign key from modules to courses_new
ALTER TABLE public.modules 
ADD CONSTRAINT modules_course_id_fkey 
FOREIGN KEY (course_id) REFERENCES public.courses_new(id) ON DELETE SET NULL;

-- Step 9: Drop old tables (CASCADE will drop dependent objects)
DROP TABLE public.courses CASCADE;
DROP TABLE public.course_folders CASCADE;

-- Step 10: Rename courses_new to courses
ALTER TABLE public.courses_new RENAME TO courses;

-- Step 11: Enable RLS on new tables
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- Step 12: Create RLS policies for courses
CREATE POLICY "Users can view their own courses"
ON public.courses FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Users can create their own courses"
ON public.courses FOR INSERT
WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update their own courses"
ON public.courses FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete their own courses"
ON public.courses FOR DELETE
USING (auth.uid() = owner_id);

-- Step 13: Create RLS policies for modules
CREATE POLICY "Users can view their own modules"
ON public.modules FOR SELECT
USING (auth.uid() = owner_id);

CREATE POLICY "Users can create their own modules"
ON public.modules FOR INSERT
WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Users can update their own modules"
ON public.modules FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Users can delete their own modules"
ON public.modules FOR DELETE
USING (auth.uid() = owner_id);

CREATE POLICY "Users can view public modules"
ON public.modules FOR SELECT
USING (is_public = true);

-- Step 14: Create trigger for updated_at on both tables
CREATE TRIGGER update_courses_updated_at
BEFORE UPDATE ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER update_modules_updated_at
BEFORE UPDATE ON public.modules
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();

-- Step 15: Recreate RLS policies for words (now referencing modules)
DROP POLICY IF EXISTS "Course owners can manage words" ON public.words;
DROP POLICY IF EXISTS "Users can view words of accessible courses" ON public.words;

CREATE POLICY "Module owners can manage words"
ON public.words FOR ALL
USING (EXISTS (
  SELECT 1 FROM public.modules
  WHERE modules.id = words.module_id AND modules.owner_id = auth.uid()
));

CREATE POLICY "Users can view words of accessible modules"
ON public.words FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.modules
  WHERE modules.id = words.module_id AND (modules.is_public = true OR modules.owner_id = auth.uid())
));

-- Step 16: Recreate RLS policies for lessons (now referencing modules)
DROP POLICY IF EXISTS "Course owners can manage lessons" ON public.lessons;
DROP POLICY IF EXISTS "Users can view lessons of accessible courses" ON public.lessons;

CREATE POLICY "Module owners can manage lessons"
ON public.lessons FOR ALL
USING (EXISTS (
  SELECT 1 FROM public.modules
  WHERE modules.id = lessons.module_id AND modules.owner_id = auth.uid()
));

CREATE POLICY "Users can view lessons of accessible modules"
ON public.lessons FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.modules
  WHERE modules.id = lessons.module_id AND (modules.is_public = true OR modules.owner_id = auth.uid())
));

-- Step 17: Recreate RLS policies for lesson_blocks (now referencing modules)
DROP POLICY IF EXISTS "Course owners can delete lesson blocks" ON public.lesson_blocks;
DROP POLICY IF EXISTS "Course owners can insert lesson blocks" ON public.lesson_blocks;
DROP POLICY IF EXISTS "Course owners can update lesson blocks" ON public.lesson_blocks;
DROP POLICY IF EXISTS "Course owners can view lesson blocks" ON public.lesson_blocks;

CREATE POLICY "Module owners can delete lesson blocks"
ON public.lesson_blocks FOR DELETE
USING (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_blocks.lesson_id AND m.owner_id = auth.uid()
));

CREATE POLICY "Module owners can insert lesson blocks"
ON public.lesson_blocks FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_blocks.lesson_id AND m.owner_id = auth.uid()
));

CREATE POLICY "Module owners can update lesson blocks"
ON public.lesson_blocks FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_blocks.lesson_id AND m.owner_id = auth.uid()
));

CREATE POLICY "Module owners can view lesson blocks"
ON public.lesson_blocks FOR SELECT
USING (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_blocks.lesson_id AND (m.owner_id = auth.uid() OR m.is_public = true)
));

-- Step 18: Recreate RLS policies for lesson_activities (now referencing modules)
DROP POLICY IF EXISTS "Users can create lesson activities for their courses" ON public.lesson_activities;
DROP POLICY IF EXISTS "Users can delete their lesson activities" ON public.lesson_activities;
DROP POLICY IF EXISTS "Users can update their lesson activities" ON public.lesson_activities;
DROP POLICY IF EXISTS "Users can view lesson activities through course ownership" ON public.lesson_activities;

CREATE POLICY "Users can create lesson activities for their modules"
ON public.lesson_activities FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_activities.lesson_id AND m.owner_id = auth.uid()
));

CREATE POLICY "Users can delete their lesson activities"
ON public.lesson_activities FOR DELETE
USING (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_activities.lesson_id AND m.owner_id = auth.uid()
));

CREATE POLICY "Users can update their lesson activities"
ON public.lesson_activities FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_activities.lesson_id AND m.owner_id = auth.uid()
));

CREATE POLICY "Users can view lesson activities through module ownership"
ON public.lesson_activities FOR SELECT
USING (EXISTS (
  SELECT 1 FROM lessons l
  JOIN modules m ON m.id = l.module_id
  WHERE l.id = lesson_activities.lesson_id AND m.owner_id = auth.uid()
));