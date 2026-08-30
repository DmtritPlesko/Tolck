
-- Tighten INSERT policies to require profile ownership and prevent NULL created_by abuse
DROP POLICY IF EXISTS "Insert corpus insights" ON public.corpus_insights;
CREATE POLICY "Insert corpus insights"
ON public.corpus_insights
FOR INSERT
TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.language_profiles lp
    WHERE lp.id = corpus_insights.language_profile_id
      AND lp.created_by = auth.uid()
  )
);

DROP POLICY IF EXISTS "Authenticated insert learned rules" ON public.language_learned_rules;
CREATE POLICY "Authenticated insert learned rules"
ON public.language_learned_rules
FOR INSERT
TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.language_profiles lp
    WHERE lp.id = language_learned_rules.language_profile_id
      AND lp.created_by = auth.uid()
  )
);

-- Allow service_role to purge suppressed emails (hygiene/PII retention)
CREATE POLICY "Service role can delete suppressed emails"
ON public.suppressed_emails
FOR DELETE
TO public
USING (auth.role() = 'service_role');

-- Tighten course-files student read access: require BOTH teacher folder AND module folder match an active assignment
DROP POLICY IF EXISTS "Assigned students can view course files" ON storage.objects;
CREATE POLICY "Assigned students can view course files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'course-files'
  AND EXISTS (
    SELECT 1 FROM public.student_assignments sa
    WHERE sa.student_id = auth.uid()
      AND (sa.teacher_id)::text = (storage.foldername(objects.name))[1]
      AND (sa.module_id)::text = (storage.foldername(objects.name))[2]
  )
);
