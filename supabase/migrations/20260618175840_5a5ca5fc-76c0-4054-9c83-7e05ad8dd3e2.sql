-- Language profiles are a shared catalog (the single source of truth for all
-- generated content). The previous migration restricted SELECT to creator-only,
-- which hid 30 of 36 seeded profiles (created_by IS NULL) from every user and
-- broke both the language picker and course flag rendering.
-- Restore read access for all authenticated users; mutation policies stay strict.

DROP POLICY IF EXISTS "Users can view own language profiles" ON public.language_profiles;

CREATE POLICY "Authenticated users can view language profiles"
ON public.language_profiles
FOR SELECT
TO authenticated
USING (true);