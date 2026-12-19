-- User agreements and terms acceptance tracking

-- User agreements table (append-only audit log)
CREATE TABLE IF NOT EXISTS public.user_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  terms_version TEXT NOT NULL,
  accepted BOOLEAN NOT NULL DEFAULT false,
  accepted_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_agreements_date_check CHECK (
    (accepted = true AND accepted_at IS NOT NULL AND declined_at IS NULL) OR
    (accepted = false AND declined_at IS NOT NULL AND accepted_at IS NULL)
  )
);

-- Index for quick lookups of user's latest agreement
CREATE INDEX IF NOT EXISTS idx_user_agreements_user_version 
  ON public.user_agreements (user_id, terms_version, created_at DESC);

-- Enable RLS
ALTER TABLE public.user_agreements ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Users can only read and insert their own agreements
CREATE POLICY "Users can view own agreements"
  ON public.user_agreements FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own agreements"
  ON public.user_agreements FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- No UPDATE or DELETE policies - agreements are append-only audit records

-- Helper function to check if current user has accepted current terms
-- Uses auth.uid() to only check the authenticated caller's status
CREATE OR REPLACE FUNCTION public.has_accepted_terms(
  p_terms_version TEXT DEFAULT '2026-07-29'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  has_accepted BOOLEAN;
BEGIN
  -- Must be authenticated
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  -- Check if current user has an accepted agreement for this version
  SELECT EXISTS (
    SELECT 1 
    FROM public.user_agreements
    WHERE user_id = auth.uid()
      AND terms_version = p_terms_version
      AND accepted = true
  ) INTO has_accepted;
  
  RETURN COALESCE(has_accepted, false);
END;
$$;

-- Function for users to record their agreement acceptance
-- Only allows recording for the authenticated caller
CREATE OR REPLACE FUNCTION public.record_user_agreement(
  p_terms_version TEXT,
  p_accepted BOOLEAN
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  agreement_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Insert the agreement record for current user only
  INSERT INTO public.user_agreements (
    user_id,
    terms_version,
    accepted,
    accepted_at,
    declined_at
  ) VALUES (
    auth.uid(),
    p_terms_version,
    p_accepted,
    CASE WHEN p_accepted THEN now() ELSE NULL END,
    CASE WHEN NOT p_accepted THEN now() ELSE NULL END
  )
  RETURNING id INTO agreement_id;
  
  RETURN agreement_id;
END;
$$;

-- Secure function permissions: revoke from PUBLIC and anon, grant only to authenticated
REVOKE ALL ON FUNCTION public.has_accepted_terms FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_accepted_terms TO authenticated;

REVOKE ALL ON FUNCTION public.record_user_agreement FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_user_agreement TO authenticated;

-- Add helper view for user's current terms status
CREATE OR REPLACE VIEW public.user_current_terms_status
WITH (security_invoker = true) AS
SELECT DISTINCT ON (user_id)
  user_id,
  terms_version,
  accepted,
  accepted_at,
  declined_at,
  created_at
FROM public.user_agreements
WHERE user_id = auth.uid()
ORDER BY user_id, created_at DESC;

GRANT SELECT ON public.user_current_terms_status TO authenticated;
