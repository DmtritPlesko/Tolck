CREATE POLICY "Students can view game configs of assigned modules"
ON public.module_game_configs
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.module_id = module_game_configs.module_id
      AND sa.student_id = auth.uid()
  )
);