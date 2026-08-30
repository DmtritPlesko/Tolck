CREATE POLICY "Authenticated can view confirmed language profiles"
ON public.language_profiles
FOR SELECT
TO authenticated
USING (is_confirmed = true);