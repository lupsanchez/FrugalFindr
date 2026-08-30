-- Trust & safety: reports, account deletion, moderation helpers

CREATE TABLE IF NOT EXISTS public.listing_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('yard_sale', 'thrift')),
  listing_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN (
    'spam', 'inappropriate', 'misleading', 'safety', 'other'
  )),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'actioned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  UNIQUE (reporter_id, listing_type, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_listing_reports_status ON public.listing_reports (status, created_at DESC);

ALTER TABLE public.listing_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create reports"
  ON public.listing_reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can view own reports"
  ON public.listing_reports FOR SELECT
  USING (auth.uid() = reporter_id);

-- Soft-delete flag for moderation
ALTER TABLE public.yard_sales
  ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.thrift_listings
  ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN NOT NULL DEFAULT false;

-- Account deletion cleans public data; auth.users removed via delete-account Edge Function
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.funnel_events WHERE user_id = auth.uid();
  DELETE FROM public.location_events WHERE user_id = auth.uid();
  DELETE FROM public.subscriptions WHERE user_id = auth.uid();
  DELETE FROM public.listing_reports WHERE reporter_id = auth.uid();
  DELETE FROM public.profiles WHERE id = auth.uid();
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_own_account TO authenticated;

-- Stripe / subscription tracking
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  provider TEXT NOT NULL CHECK (provider IN ('stripe', 'revenuecat', 'manual')),
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  status TEXT NOT NULL DEFAULT 'inactive' CHECK (status IN (
    'active', 'trialing', 'past_due', 'canceled', 'inactive'
  )),
  current_period_end TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own subscription"
  ON public.subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.set_subscription_tier(
  p_user_id UUID,
  p_tier TEXT,
  p_provider TEXT,
  p_customer_id TEXT DEFAULT NULL,
  p_subscription_id TEXT DEFAULT NULL,
  p_status TEXT DEFAULT 'active',
  p_period_end TIMESTAMPTZ DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_tier NOT IN ('free', 'premium') THEN
    RAISE EXCEPTION 'Invalid tier';
  END IF;

  UPDATE public.profiles
  SET subscription_tier = p_tier
  WHERE id = p_user_id;

  INSERT INTO public.subscriptions (
    user_id, provider, provider_customer_id, provider_subscription_id,
    status, current_period_end, updated_at
  ) VALUES (
    p_user_id, p_provider, p_customer_id, p_subscription_id,
    p_status, p_period_end, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    provider = EXCLUDED.provider,
    provider_customer_id = COALESCE(EXCLUDED.provider_customer_id, public.subscriptions.provider_customer_id),
    provider_subscription_id = COALESCE(EXCLUDED.provider_subscription_id, public.subscriptions.provider_subscription_id),
    status = EXCLUDED.status,
    current_period_end = EXCLUDED.current_period_end,
    updated_at = now();
END;
$$;

-- Only service role should call set_subscription_tier from Edge Functions
REVOKE ALL ON FUNCTION public.set_subscription_tier FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_subscription_tier TO service_role;

-- Analytics funnel events (product analytics, not location)
CREATE TABLE IF NOT EXISTS public.funnel_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_name TEXT NOT NULL,
  properties JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_funnel_events_name_created
  ON public.funnel_events (event_name, created_at DESC);

ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own funnel events"
  ON public.funnel_events FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can view own funnel events"
  ON public.funnel_events FOR SELECT
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.track_funnel_event(
  p_event_name TEXT,
  p_properties JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  event_id UUID;
BEGIN
  INSERT INTO public.funnel_events (user_id, event_name, properties)
  VALUES (auth.uid(), p_event_name, p_properties)
  RETURNING id INTO event_id;
  RETURN event_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_funnel_event TO authenticated, anon;
