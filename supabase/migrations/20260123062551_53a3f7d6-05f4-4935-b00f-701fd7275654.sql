-- Fix PUBLIC_USER_DATA: Restrict achievements table to authenticated users only
-- Drop the overly permissive public SELECT policy
DROP POLICY IF EXISTS "Anyone can view achievements" ON public.achievements;

-- Create new policy that requires authentication
CREATE POLICY "Authenticated users can view achievements" 
ON public.achievements 
FOR SELECT 
USING (auth.uid() IS NOT NULL);

-- Fix PUBLIC_LANGUAGE_DATA: Restrict language_profiles table to authenticated users only
-- Drop the overly permissive public SELECT policy
DROP POLICY IF EXISTS "Anyone can view language profiles" ON public.language_profiles;

-- Create new policy that requires authentication
CREATE POLICY "Authenticated users can view language profiles" 
ON public.language_profiles 
FOR SELECT 
USING (auth.uid() IS NOT NULL);