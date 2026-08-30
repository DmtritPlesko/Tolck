CREATE TABLE public.pedagogical_engine_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  function_name text NOT NULL DEFAULT 'generate-mini-course',
  request_context jsonb NOT NULL DEFAULT '{}'::jsonb,
  pedagogical_spec jsonb,
  quality_report jsonb,
  quality_passed boolean,
  ai_model text,
  duration_ms integer,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE INDEX idx_pedagogical_engine_logs_user ON public.pedagogical_engine_logs(user_id, created_at DESC);
GRANT SELECT ON public.pedagogical_engine_logs TO authenticated;
GRANT ALL ON public.pedagogical_engine_logs TO service_role;
ALTER TABLE public.pedagogical_engine_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own pedagogical logs" ON public.pedagogical_engine_logs FOR SELECT TO authenticated USING (user_id = auth.uid());