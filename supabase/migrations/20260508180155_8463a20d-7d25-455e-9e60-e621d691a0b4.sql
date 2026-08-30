ALTER TABLE public.module_game_configs
DROP CONSTRAINT IF EXISTS module_game_configs_game_type_check;

ALTER TABLE public.module_game_configs
ADD CONSTRAINT module_game_configs_game_type_check
CHECK (game_type IN ('quiz', 'blaster', 'match_pairs', 'plane', 'tictactoe', 'puzzle', 'soup'));