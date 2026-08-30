CREATE INDEX IF NOT EXISTS idx_modules_owner_id ON public.modules(owner_id);
CREATE INDEX IF NOT EXISTS idx_courses_owner_id ON public.courses(owner_id);
CREATE INDEX IF NOT EXISTS idx_modules_owner_course ON public.modules(owner_id, course_id);