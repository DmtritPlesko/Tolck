-- Restore public read access to the language catalog. This table contains
-- only linguistic metadata (phonetics, grammar, cultural context) that is
-- shared across the platform — the app's course-creation flow needs the
-- full catalog visible to every signed-in user.
DROP POLICY IF EXISTS "Authenticated can view language catalog" ON public.language_profiles;

CREATE POLICY "Authenticated can view language catalog"
ON public.language_profiles
FOR SELECT
TO authenticated
USING (true);