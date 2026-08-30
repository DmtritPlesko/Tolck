
-- Track terms and privacy policy acceptance
CREATE TABLE public.user_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_accepted_at timestamp with time zone NOT NULL DEFAULT now(),
  privacy_accepted_at timestamp with time zone NOT NULL DEFAULT now(),
  terms_version text NOT NULL DEFAULT '1.0',
  privacy_version text NOT NULL DEFAULT '1.0',
  ip_address text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, terms_version, privacy_version)
);

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own consents"
ON public.user_consents FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own consents"
ON public.user_consents FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Auto-accept for all existing users
INSERT INTO public.user_consents (user_id, terms_version, privacy_version)
SELECT id, '1.0', '1.0' FROM auth.users
ON CONFLICT DO NOTHING;
