DROP POLICY IF EXISTS "View own corrections or as supervisor" ON public.user_corrections;
CREATE POLICY "View own corrections or as supervisor"
  ON public.user_corrections FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_supervisor_of(auth.uid(), user_id)
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
    OR public.has_role(auth.uid(), 'moderator')
  );

DROP POLICY IF EXISTS "Update own corrections" ON public.user_corrections;
CREATE POLICY "Update own corrections"
  ON public.user_corrections FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
    OR public.has_role(auth.uid(), 'moderator')
  );