DROP POLICY IF EXISTS "Authenticated can view confirmed language profiles" ON public.language_profiles;

CREATE POLICY "Authenticated can view language catalog"
ON public.language_profiles
FOR SELECT
TO authenticated
USING (true);