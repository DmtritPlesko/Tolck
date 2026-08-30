-- Create language_profiles table for storing analyzed language data
CREATE TABLE public.language_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Language identification
  language_code TEXT NOT NULL,
  language_name TEXT NOT NULL,
  language_variant TEXT, -- dialect, regional variant
  language_family TEXT,
  language_subfamily TEXT,
  
  -- Confirmation status
  is_confirmed BOOLEAN NOT NULL DEFAULT false,
  confirmation_test_data JSONB, -- stores mini-test questions and answers
  confidence_score NUMERIC(3,2) CHECK (confidence_score >= 0 AND confidence_score <= 1),
  
  -- Linguistic analysis
  writing_system TEXT, -- latin, cyrillic, arabic, etc.
  morphological_type TEXT, -- analytic, agglutinative, inflectional, polysynthetic
  word_order TEXT, -- SVO, SOV, VSO, etc.
  phonetic_system JSONB, -- phonemes, stress rules
  grammatical_categories JSONB, -- tense, case, gender, aspect, etc.
  syntactic_features JSONB,
  
  -- Lexical analysis
  core_vocabulary JSONB, -- high-frequency words
  functional_words JSONB, -- prepositions, conjunctions, etc.
  word_formation_patterns JSONB,
  
  -- Methodological recommendations
  learning_sequence JSONB, -- recommended order of topics
  common_difficulties JSONB, -- typical learner problems
  typical_mistakes JSONB, -- common errors
  
  -- Cultural context
  cultural_context JSONB, -- politeness, forms of address, taboos
  cultural_notes TEXT,
  
  -- Metadata
  analysis_version TEXT NOT NULL DEFAULT '1.0',
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Unique constraint on language + variant
  UNIQUE(language_code, language_variant)
);

-- Enable RLS
ALTER TABLE public.language_profiles ENABLE ROW LEVEL SECURITY;

-- Anyone can view language profiles (they are shared knowledge)
CREATE POLICY "Anyone can view language profiles" 
ON public.language_profiles 
FOR SELECT 
USING (true);

-- Authenticated users can create language profiles
CREATE POLICY "Authenticated users can create language profiles" 
ON public.language_profiles 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

-- Creators can update their profiles
CREATE POLICY "Creators can update their profiles" 
ON public.language_profiles 
FOR UPDATE 
USING (auth.uid() = created_by);

-- Create trigger for updated_at
CREATE TRIGGER update_language_profiles_updated_at
BEFORE UPDATE ON public.language_profiles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();

-- Link courses to language profiles
ALTER TABLE public.courses 
ADD COLUMN language_profile_id UUID REFERENCES public.language_profiles(id);

-- Index for faster lookups
CREATE INDEX idx_language_profiles_code ON public.language_profiles(language_code);
CREATE INDEX idx_language_profiles_code_variant ON public.language_profiles(language_code, language_variant);
CREATE INDEX idx_courses_language_profile ON public.courses(language_profile_id);