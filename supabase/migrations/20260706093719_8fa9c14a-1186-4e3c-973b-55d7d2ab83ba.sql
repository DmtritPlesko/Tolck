ALTER TABLE public.lesson_blocks DROP CONSTRAINT lesson_blocks_block_type_check;
ALTER TABLE public.lesson_blocks ADD CONSTRAINT lesson_blocks_block_type_check
  CHECK (block_type = ANY (ARRAY['text'::text, 'image'::text, 'file'::text, 'audio'::text, 'video_url'::text, 'game'::text, 'divider'::text, 'exercise'::text, 'wordwall'::text]));