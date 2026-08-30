
CREATE TABLE public.module_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  material_type text NOT NULL CHECK (material_type IN ('text','link','file','image','document')),
  title text,
  content text,
  file_url text,
  file_name text,
  mime_type text,
  file_size bigint,
  order_index integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_module_materials_module ON public.module_materials(module_id);

ALTER TABLE public.module_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Module owners can manage materials"
ON public.module_materials FOR ALL
USING (EXISTS (SELECT 1 FROM public.modules m WHERE m.id = module_materials.module_id AND m.owner_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.modules m WHERE m.id = module_materials.module_id AND m.owner_id = auth.uid()));

CREATE POLICY "Students can view materials of assigned modules"
ON public.module_materials FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.student_assignments sa
  WHERE sa.module_id = module_materials.module_id AND sa.student_id = auth.uid()
));

CREATE POLICY "Supervisors can view child materials"
ON public.module_materials FOR SELECT
USING (EXISTS (
  SELECT 1 FROM public.modules m
  WHERE m.id = module_materials.module_id
    AND public.is_supervisor_of(auth.uid(), m.owner_id)
));

CREATE TRIGGER trg_module_materials_updated_at
BEFORE UPDATE ON public.module_materials
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
