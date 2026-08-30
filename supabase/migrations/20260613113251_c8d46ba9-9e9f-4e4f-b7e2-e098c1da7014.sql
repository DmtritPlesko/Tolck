
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Dialect branching
ALTER TABLE public.language_profiles
  ADD COLUMN IF NOT EXISTS parent_profile_id uuid REFERENCES public.language_profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS dialect_label text,
  ADD COLUMN IF NOT EXISTS is_dialect boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS language_profiles_parent_idx ON public.language_profiles(parent_profile_id);

-- 2. language_learned_rules
CREATE TABLE IF NOT EXISTS public.language_learned_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  language_profile_id uuid NOT NULL REFERENCES public.language_profiles(id) ON DELETE CASCADE,
  rule_category text NOT NULL CHECK (rule_category IN ('morphology','syntax','phonology','lexicon','orthography','pragmatics')),
  rule_summary text NOT NULL CHECK (length(rule_summary) <= 500),
  rule_detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0.5 CHECK (confidence >= 0 AND confidence <= 1),
  evidence_count integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','validated','rejected')),
  source text NOT NULL CHECK (source IN ('corpus_analysis','user_correction','explicit_feedback','manual')),
  embedding vector(1536),
  validation_notes text,
  validated_at timestamptz,
  validated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rule_detail_size CHECK (octet_length(rule_detail::text) <= 10240)
);

CREATE INDEX IF NOT EXISTS learned_rules_profile_idx ON public.language_learned_rules(language_profile_id, status);
CREATE INDEX IF NOT EXISTS learned_rules_confidence_idx ON public.language_learned_rules(language_profile_id, confidence DESC, evidence_count DESC) WHERE status = 'validated';
CREATE INDEX IF NOT EXISTS learned_rules_embedding_idx ON public.language_learned_rules USING hnsw (embedding vector_cosine_ops);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.language_learned_rules TO authenticated;
GRANT ALL ON public.language_learned_rules TO service_role;

ALTER TABLE public.language_learned_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read learned rules"
  ON public.language_learned_rules FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated insert learned rules"
  ON public.language_learned_rules FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() OR created_by IS NULL);

CREATE POLICY "Creator or profile owner updates rule"
  ON public.language_learned_rules FOR UPDATE TO authenticated
  USING (
    created_by = auth.uid()
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
  );

CREATE POLICY "Creator or profile owner deletes rule"
  ON public.language_learned_rules FOR DELETE TO authenticated
  USING (
    created_by = auth.uid()
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
  );

CREATE TRIGGER trg_learned_rules_updated_at
  BEFORE UPDATE ON public.language_learned_rules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 3. user_corrections
CREATE TABLE IF NOT EXISTS public.user_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  language_profile_id uuid REFERENCES public.language_profiles(id) ON DELETE SET NULL,
  course_id uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  module_id uuid REFERENCES public.modules(id) ON DELETE SET NULL,
  lesson_id uuid REFERENCES public.lessons(id) ON DELETE SET NULL,
  exercise_type text,
  original_text text NOT NULL CHECK (length(original_text) <= 4000),
  corrected_text text NOT NULL CHECK (length(corrected_text) <= 4000),
  user_comment text CHECK (length(coalesce(user_comment, '')) <= 2000),
  diff_analysis jsonb DEFAULT '{}'::jsonb,
  extracted_rule_id uuid REFERENCES public.language_learned_rules(id) ON DELETE SET NULL,
  processed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_corrections_profile_idx ON public.user_corrections(language_profile_id, processed);
CREATE INDEX IF NOT EXISTS user_corrections_user_idx ON public.user_corrections(user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_corrections TO authenticated;
GRANT ALL ON public.user_corrections TO service_role;

ALTER TABLE public.user_corrections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own corrections or as supervisor"
  ON public.user_corrections FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_supervisor_of(auth.uid(), user_id)
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
  );

CREATE POLICY "Insert own corrections"
  ON public.user_corrections FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Update own corrections"
  ON public.user_corrections FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid()));

CREATE TRIGGER trg_user_corrections_updated_at
  BEFORE UPDATE ON public.user_corrections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 4. corpus_insights
CREATE TABLE IF NOT EXISTS public.corpus_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  language_profile_id uuid NOT NULL REFERENCES public.language_profiles(id) ON DELETE CASCADE,
  module_material_id uuid REFERENCES public.module_materials(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  frequent_patterns jsonb NOT NULL DEFAULT '[]'::jsonb,
  dialect_markers jsonb NOT NULL DEFAULT '[]'::jsonb,
  vocabulary_frequency jsonb NOT NULL DEFAULT '{}'::jsonb,
  summary text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT insights_size CHECK (
    octet_length(frequent_patterns::text) + octet_length(dialect_markers::text) + octet_length(vocabulary_frequency::text) <= 51200
  )
);

CREATE INDEX IF NOT EXISTS corpus_insights_profile_idx ON public.corpus_insights(language_profile_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.corpus_insights TO authenticated;
GRANT ALL ON public.corpus_insights TO service_role;

ALTER TABLE public.corpus_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated read corpus insights"
  ON public.corpus_insights FOR SELECT TO authenticated USING (true);

CREATE POLICY "Insert corpus insights"
  ON public.corpus_insights FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() OR created_by IS NULL);

CREATE POLICY "Update corpus insights by creator or profile owner"
  ON public.corpus_insights FOR UPDATE TO authenticated
  USING (
    created_by = auth.uid()
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
  );

CREATE POLICY "Delete corpus insights by creator or profile owner"
  ON public.corpus_insights FOR DELETE TO authenticated
  USING (
    created_by = auth.uid()
    OR EXISTS (SELECT 1 FROM public.language_profiles lp WHERE lp.id = language_profile_id AND lp.created_by = auth.uid())
  );

CREATE TRIGGER trg_corpus_insights_updated_at
  BEFORE UPDATE ON public.corpus_insights
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 5. RPC: semantic search
CREATE OR REPLACE FUNCTION public.match_learned_rules(
  query_embedding vector(1536),
  profile_id uuid,
  match_count integer DEFAULT 5,
  min_similarity numeric DEFAULT 0.65
)
RETURNS TABLE(
  id uuid,
  rule_category text,
  rule_summary text,
  rule_detail jsonb,
  confidence numeric,
  evidence_count integer,
  status text,
  similarity numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH profile_chain AS (
    SELECT id FROM public.language_profiles WHERE id = profile_id
    UNION
    SELECT parent_profile_id FROM public.language_profiles WHERE id = profile_id AND parent_profile_id IS NOT NULL
  )
  SELECT r.id, r.rule_category, r.rule_summary, r.rule_detail,
    r.confidence, r.evidence_count, r.status,
    (1 - (r.embedding <=> query_embedding))::numeric AS similarity
  FROM public.language_learned_rules r
  WHERE r.language_profile_id IN (SELECT id FROM profile_chain WHERE id IS NOT NULL)
    AND r.embedding IS NOT NULL
    AND r.status = 'validated'
    AND (1 - (r.embedding <=> query_embedding)) >= min_similarity
  ORDER BY r.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- 6. RPC: top validated rules
CREATE OR REPLACE FUNCTION public.get_top_learned_rules(
  profile_id uuid,
  max_rules integer DEFAULT 20
)
RETURNS TABLE(
  id uuid,
  rule_category text,
  rule_summary text,
  rule_detail jsonb,
  confidence numeric,
  evidence_count integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  WITH profile_chain AS (
    SELECT id, 0 AS depth FROM public.language_profiles WHERE id = profile_id
    UNION
    SELECT parent_profile_id, 1 FROM public.language_profiles WHERE id = profile_id AND parent_profile_id IS NOT NULL
  )
  SELECT r.id, r.rule_category, r.rule_summary, r.rule_detail, r.confidence, r.evidence_count
  FROM public.language_learned_rules r
  JOIN profile_chain pc ON pc.id = r.language_profile_id
  WHERE r.status = 'validated'
  ORDER BY pc.depth ASC, (r.confidence * least(r.evidence_count, 10)) DESC
  LIMIT max_rules;
$$;
