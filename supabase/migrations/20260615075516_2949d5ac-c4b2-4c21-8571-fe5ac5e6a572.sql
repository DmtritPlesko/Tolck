
-- corpus_insights: restrict SELECT
DROP POLICY IF EXISTS "Authenticated read corpus insights" ON public.corpus_insights;
CREATE POLICY "Read corpus insights by creator or profile owner"
ON public.corpus_insights
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.language_profiles lp
    WHERE lp.id = corpus_insights.language_profile_id
      AND lp.created_by = auth.uid()
  )
);

-- language_learned_rules: restrict SELECT
DROP POLICY IF EXISTS "Authenticated read learned rules" ON public.language_learned_rules;
CREATE POLICY "Read learned rules by creator or profile owner"
ON public.language_learned_rules
FOR SELECT
TO authenticated
USING (
  created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.language_profiles lp
    WHERE lp.id = language_learned_rules.language_profile_id
      AND lp.created_by = auth.uid()
  )
);

-- storage: course-covers ownership enforcement
DROP POLICY IF EXISTS "Authenticated users can upload course covers" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update course covers" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete course covers" ON storage.objects;

CREATE POLICY "Owners can upload course covers"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'course-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Owners can update course covers"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'course-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'course-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Owners can delete course covers"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'course-covers'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
