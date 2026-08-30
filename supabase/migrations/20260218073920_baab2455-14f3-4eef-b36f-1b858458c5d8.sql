
-- Update the block_type check constraint to include 'wordwall'
ALTER TABLE public.lesson_blocks DROP CONSTRAINT IF EXISTS lesson_blocks_block_type_check;
ALTER TABLE public.lesson_blocks ADD CONSTRAINT lesson_blocks_block_type_check 
  CHECK (block_type IN ('text', 'image', 'file', 'video_url', 'game', 'divider', 'exercise', 'wordwall'));
