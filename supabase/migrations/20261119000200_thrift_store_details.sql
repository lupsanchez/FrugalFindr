-- Add place_id to thrift_listings for linking to Google Places API (New)
-- Per Google Maps Platform Terms, place IDs may be stored; other Places content should not be persistently cached.
ALTER TABLE public.thrift_listings
ADD COLUMN IF NOT EXISTS place_id TEXT;

CREATE INDEX IF NOT EXISTS idx_thrift_listings_place_id ON public.thrift_listings (place_id) WHERE place_id IS NOT NULL;

-- Rate limit table for anonymous edge function calls (abuse protection)
CREATE TABLE IF NOT EXISTS public.edge_function_rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint TEXT NOT NULL,
  client_key TEXT NOT NULL,
  request_count INT NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (endpoint, client_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_edge_function_rate_limits_window ON public.edge_function_rate_limits (endpoint, client_key, window_start);

-- RLS
ALTER TABLE public.edge_function_rate_limits ENABLE ROW LEVEL SECURITY;

-- Only service_role can write rate limits
-- No policies for authenticated/anon (no public access)

COMMENT ON TABLE public.edge_function_rate_limits IS 'Rate limiting for edge functions. Service role only. Each row tracks requests per endpoint+client per minute window.';
COMMENT ON COLUMN public.thrift_listings.place_id IS 'Google Places API (New) place identifier for fetching store details. Stored per Google Maps Platform Terms.';
