-- Create favorite_facts table to store saved cultural facts
CREATE TABLE public.favorite_facts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  fact_type text NOT NULL,
  fact_content text NOT NULL,
  language_name text NOT NULL,
  language_code text NOT NULL,
  saved_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.favorite_facts ENABLE ROW LEVEL SECURITY;

-- Users can view their own favorites
CREATE POLICY "Users can view own favorites"
ON public.favorite_facts
FOR SELECT
USING (auth.uid() = user_id);

-- Users can save facts
CREATE POLICY "Users can save facts"
ON public.favorite_facts
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can remove from favorites
CREATE POLICY "Users can remove favorites"
ON public.favorite_facts
FOR DELETE
USING (auth.uid() = user_id);

-- Add index for faster lookups
CREATE INDEX idx_favorite_facts_user_id ON public.favorite_facts(user_id);
CREATE INDEX idx_favorite_facts_content ON public.favorite_facts(user_id, fact_content);