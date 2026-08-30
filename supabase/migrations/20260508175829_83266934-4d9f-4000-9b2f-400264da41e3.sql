CREATE TABLE public.module_game_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL CHECK (game_type IN ('blaster', 'match_pairs', 'plane', 'tictactoe', 'puzzle', 'soup')),
  settings JSONB NOT NULL DEFAULT '{}',
  created_by UUID NOT NULL DEFAULT auth.uid(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (module_id, game_type),
  CONSTRAINT module_game_configs_settings_size_limit CHECK (pg_column_size(settings) <= 100000)
);

ALTER TABLE public.module_game_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Module owners can view game configs"
ON public.module_game_configs
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.modules m
    WHERE m.id = module_game_configs.module_id
      AND m.owner_id = auth.uid()
  )
);

CREATE POLICY "Module owners can create game configs"
ON public.module_game_configs
FOR INSERT
WITH CHECK (
  auth.uid() = created_by
  AND EXISTS (
    SELECT 1
    FROM public.modules m
    WHERE m.id = module_game_configs.module_id
      AND m.owner_id = auth.uid()
  )
);

CREATE POLICY "Module owners can update game configs"
ON public.module_game_configs
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.modules m
    WHERE m.id = module_game_configs.module_id
      AND m.owner_id = auth.uid()
  )
)
WITH CHECK (
  auth.uid() = created_by
  AND EXISTS (
    SELECT 1
    FROM public.modules m
    WHERE m.id = module_game_configs.module_id
      AND m.owner_id = auth.uid()
  )
);

CREATE POLICY "Module owners can delete game configs"
ON public.module_game_configs
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.modules m
    WHERE m.id = module_game_configs.module_id
      AND m.owner_id = auth.uid()
  )
);

CREATE INDEX idx_module_game_configs_module_id ON public.module_game_configs(module_id);

CREATE TRIGGER update_module_game_configs_updated_at
BEFORE UPDATE ON public.module_game_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();