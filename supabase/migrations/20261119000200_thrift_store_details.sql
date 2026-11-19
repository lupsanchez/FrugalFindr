-- Add place_id to thrift_listings for linking to Google Places API
ALTER TABLE public.thrift_listings
ADD COLUMN place_id TEXT;

CREATE INDEX idx_thrift_listings_place_id ON public.thrift_listings (place_id) WHERE place_id IS NOT NULL;

-- Cache table for store details from external provider
CREATE TABLE public.thrift_store_details_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thrift_listing_id UUID NOT NULL REFERENCES public.thrift_listings(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'google_places',
  details_json JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '24 hours',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (thrift_listing_id)
);

CREATE INDEX idx_thrift_store_details_cache_expires ON public.thrift_store_details_cache (expires_at);
CREATE INDEX idx_thrift_store_details_cache_place_id ON public.thrift_store_details_cache (place_id);

-- RLS
ALTER TABLE public.thrift_store_details_cache ENABLE ROW LEVEL SECURITY;

-- Public read for active thrift listing details
CREATE POLICY "Cache is readable for active listings"
  ON public.thrift_store_details_cache FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.thrift_listings
      WHERE id = thrift_store_details_cache.thrift_listing_id
        AND (status = 'active' OR owner_id = auth.uid())
    )
  );

-- Only service_role can write (edge function uses service_role)
-- No INSERT/UPDATE/DELETE policies for authenticated/anon

COMMENT ON TABLE public.thrift_store_details_cache IS 'Cached external provider data for thrift store details (hours, photos, reviews). 24h TTL. Writable only by service role.';
COMMENT ON COLUMN public.thrift_listings.place_id IS 'External provider place identifier (e.g. Google Places place_id) for fetching store details.';
