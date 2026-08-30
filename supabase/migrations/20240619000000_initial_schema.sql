-- FrugalFindr initial schema
CREATE EXTENSION IF NOT EXISTS postgis;

-- Profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  home_city TEXT,
  home_state TEXT,
  subscription_tier TEXT NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'premium')),
  location_analytics_opt_in BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tag catalog
CREATE TABLE public.tags (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE
);

-- Subscription limits
CREATE TABLE public.subscription_limits (
  tier TEXT PRIMARY KEY CHECK (tier IN ('free', 'premium')),
  yard_sales_per_month INT NOT NULL,
  advance_view_days INT NOT NULL,
  max_thrift_listings INT NOT NULL
);

INSERT INTO public.subscription_limits (tier, yard_sales_per_month, advance_view_days, max_thrift_listings)
VALUES ('free', 3, 0, 1), ('premium', 20, 7, -1);

-- Yard sales (exact location private; exposed via view)
CREATE TABLE public.yard_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  image_paths TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT yard_sales_end_after_start CHECK (end_at > start_at)
);

-- Thrift shops and booths
CREATE TABLE public.thrift_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  listing_type TEXT NOT NULL CHECK (listing_type IN ('shop', 'booth')),
  name TEXT NOT NULL,
  description TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  hours_json JSONB DEFAULT '{}',
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT,
  website TEXT,
  phone TEXT,
  image_paths TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Location analytics events (opt-in)
CREATE TABLE public.location_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('app_open', 'sale_view', 'directions_tap', 'check_in')),
  location GEOGRAPHY(POINT, 4326),
  geohash TEXT,
  city TEXT,
  state TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Aggregated heatmap cells
CREATE TABLE public.analytics_heatmap_cells (
  id SERIAL PRIMARY KEY,
  geohash TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_count INT NOT NULL DEFAULT 0,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  UNIQUE (geohash, event_type, period_start)
);

-- Indexes
CREATE INDEX idx_yard_sales_location ON public.yard_sales USING GIST (location);
CREATE INDEX idx_yard_sales_dates ON public.yard_sales (start_at, end_at);
CREATE INDEX idx_yard_sales_published ON public.yard_sales (start_at) WHERE status = 'published';
CREATE INDEX idx_thrift_listings_location ON public.thrift_listings USING GIST (location);
CREATE INDEX idx_location_events_created ON public.location_events (created_at);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER yard_sales_updated_at
  BEFORE UPDATE ON public.yard_sales
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER thrift_listings_updated_at
  BEFORE UPDATE ON public.thrift_listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- New user profile trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Subscription helpers
CREATE OR REPLACE FUNCTION public.get_advance_view_days(p_user_id UUID)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sl.advance_view_days
  FROM public.profiles p
  JOIN public.subscription_limits sl ON sl.tier = p.subscription_tier
  WHERE p.id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.check_yard_sale_monthly_limit()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  max_sales INT;
  current_count INT;
BEGIN
  SELECT sl.yard_sales_per_month INTO max_sales
  FROM public.profiles p
  JOIN public.subscription_limits sl ON sl.tier = p.subscription_tier
  WHERE p.id = auth.uid();

  SELECT COUNT(*) INTO current_count
  FROM public.yard_sales
  WHERE host_id = auth.uid()
    AND created_at >= date_trunc('month', now());

  RETURN current_count < max_sales;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_thrift_listing_limit()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  max_listings INT;
  current_count INT;
BEGIN
  SELECT sl.max_thrift_listings INTO max_listings
  FROM public.profiles p
  JOIN public.subscription_limits sl ON sl.tier = p.subscription_tier
  WHERE p.id = auth.uid();

  IF max_listings = -1 THEN
    RETURN true;
  END IF;

  SELECT COUNT(*) INTO current_count
  FROM public.thrift_listings
  WHERE owner_id = auth.uid() AND status = 'active';

  RETURN current_count < max_listings;
END;
$$;

-- Public yard sales view (time-gated location)
CREATE OR REPLACE VIEW public.yard_sales_public
WITH (security_invoker = true) AS
SELECT
  ys.id,
  ys.host_id,
  ys.title,
  ys.description,
  ys.start_at,
  ys.end_at,
  ys.city,
  ys.state,
  ys.postal_code,
  ys.tags,
  ys.image_paths,
  ys.status,
  ys.created_at,
  (now() >= ys.start_at AND now() <= ys.end_at) AS location_visible,
  CASE
    WHEN now() >= ys.start_at AND now() <= ys.end_at THEN ys.location
    ELSE NULL
  END AS display_location,
  CASE
    WHEN now() >= ys.start_at AND now() <= ys.end_at THEN ys.address_line
    ELSE NULL
  END AS address_line
FROM public.yard_sales ys
WHERE ys.status = 'published'
  AND ys.end_at >= now();

-- Nearby yard sales RPC
CREATE OR REPLACE FUNCTION public.nearby_yard_sales(
  user_lat DOUBLE PRECISION,
  user_lng DOUBLE PRECISION,
  radius_m DOUBLE PRECISION DEFAULT 50000,
  filter_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  id UUID,
  host_id UUID,
  title TEXT,
  description TEXT,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  city TEXT,
  state TEXT,
  postal_code TEXT,
  tags TEXT[],
  image_paths TEXT[],
  location_visible BOOLEAN,
  display_lat DOUBLE PRECISION,
  display_lng DOUBLE PRECISION,
  address_line TEXT,
  distance_m DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  advance_days INT := 0;
  user_point GEOGRAPHY;
BEGIN
  user_point := ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography;

  IF auth.uid() IS NOT NULL THEN
    advance_days := COALESCE(public.get_advance_view_days(auth.uid()), 0);
  END IF;

  RETURN QUERY
  SELECT
    ysp.id,
    ysp.host_id,
    ysp.title,
    ysp.description,
    ysp.start_at,
    ysp.end_at,
    ysp.city,
    ysp.state,
    ysp.postal_code,
    ysp.tags,
    ysp.image_paths,
    ysp.location_visible,
    CASE WHEN ysp.display_location IS NOT NULL
      THEN ST_Y(ysp.display_location::geometry) ELSE NULL END,
    CASE WHEN ysp.display_location IS NOT NULL
      THEN ST_X(ysp.display_location::geometry) ELSE NULL END,
    ysp.address_line,
    ST_Distance(ys.location, user_point) AS distance_m
  FROM public.yard_sales_public ysp
  JOIN public.yard_sales ys ON ys.id = ysp.id
  WHERE ysp.start_at::date <= filter_date + advance_days
    AND ysp.end_at::date >= filter_date
    AND ST_DWithin(ys.location, user_point, radius_m)
  ORDER BY distance_m;
END;
$$;

-- Nearby thrift listings RPC
CREATE OR REPLACE FUNCTION public.nearby_thrift_listings(
  user_lat DOUBLE PRECISION,
  user_lng DOUBLE PRECISION,
  radius_m DOUBLE PRECISION DEFAULT 50000
)
RETURNS TABLE (
  id UUID,
  owner_id UUID,
  listing_type TEXT,
  name TEXT,
  description TEXT,
  tags TEXT[],
  hours_json JSONB,
  city TEXT,
  state TEXT,
  address_line TEXT,
  website TEXT,
  phone TEXT,
  image_paths TEXT[],
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  distance_m DOUBLE PRECISION
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_point GEOGRAPHY;
BEGIN
  user_point := ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography;

  RETURN QUERY
  SELECT
    tl.id,
    tl.owner_id,
    tl.listing_type,
    tl.name,
    tl.description,
    tl.tags,
    tl.hours_json,
    tl.city,
    tl.state,
    tl.address_line,
    tl.website,
    tl.phone,
    tl.image_paths,
    ST_Y(tl.location::geometry),
    ST_X(tl.location::geometry),
    ST_Distance(tl.location, user_point) AS distance_m
  FROM public.thrift_listings tl
  WHERE tl.status = 'active'
    AND ST_DWithin(tl.location, user_point, radius_m)
  ORDER BY distance_m;
END;
$$;

-- Record location event (opt-in enforced in app + policy)
CREATE OR REPLACE FUNCTION public.record_location_event(
  p_event_type TEXT,
  p_lat DOUBLE PRECISION DEFAULT NULL,
  p_lng DOUBLE PRECISION DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_state TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  event_id UUID;
  opt_in BOOLEAN;
BEGIN
  SELECT location_analytics_opt_in INTO opt_in
  FROM public.profiles WHERE id = auth.uid();

  IF NOT COALESCE(opt_in, false) THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.location_events (user_id, event_type, location, city, state, metadata)
  VALUES (
    auth.uid(),
    p_event_type,
    CASE WHEN p_lat IS NOT NULL AND p_lng IS NOT NULL
      THEN ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
      ELSE NULL END,
    p_city,
    p_state,
    p_metadata
  )
  RETURNING id INTO event_id;

  RETURN event_id;
END;
$$;

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yard_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thrift_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_heatmap_cells ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Tags are viewable by everyone"
  ON public.tags FOR SELECT USING (true);

CREATE POLICY "Subscription limits are viewable by everyone"
  ON public.subscription_limits FOR SELECT USING (true);

CREATE POLICY "Hosts can view own yard sales"
  ON public.yard_sales FOR SELECT USING (auth.uid() = host_id);

CREATE POLICY "Hosts can insert yard sales within limit"
  ON public.yard_sales FOR INSERT
  WITH CHECK (auth.uid() = host_id AND public.check_yard_sale_monthly_limit());

CREATE POLICY "Hosts can update own yard sales"
  ON public.yard_sales FOR UPDATE USING (auth.uid() = host_id);

CREATE POLICY "Hosts can delete own yard sales"
  ON public.yard_sales FOR DELETE USING (auth.uid() = host_id);

CREATE POLICY "Active thrift listings are public"
  ON public.thrift_listings FOR SELECT
  USING (status = 'active' OR auth.uid() = owner_id);

CREATE POLICY "Owners can insert thrift within limit"
  ON public.thrift_listings FOR INSERT
  WITH CHECK (auth.uid() = owner_id AND public.check_thrift_listing_limit());

CREATE POLICY "Owners can update own thrift listings"
  ON public.thrift_listings FOR UPDATE USING (auth.uid() = owner_id);

CREATE POLICY "Owners can delete own thrift listings"
  ON public.thrift_listings FOR DELETE USING (auth.uid() = owner_id);

CREATE POLICY "Users can view own location events"
  ON public.location_events FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own location events when opted in"
  ON public.location_events FOR INSERT
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND location_analytics_opt_in = true
    )
  );

CREATE POLICY "Heatmap cells are public read"
  ON public.analytics_heatmap_cells FOR SELECT USING (true);

-- Storage buckets
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('yard-sale-images', 'yard-sale-images', true),
  ('thrift-images', 'thrift-images', true),
  ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read yard sale images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'yard-sale-images');

CREATE POLICY "Auth upload yard sale images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'yard-sale-images' AND
    auth.role() = 'authenticated' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Owners update yard sale images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'yard-sale-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Owners delete yard sale images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'yard-sale-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Public read thrift images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'thrift-images');

CREATE POLICY "Auth upload thrift images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'thrift-images' AND
    auth.role() = 'authenticated' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Owners update thrift images"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'thrift-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Owners delete thrift images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'thrift-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Public read avatars"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "Auth upload avatars"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars' AND
    auth.role() = 'authenticated' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Owners update avatars"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Owners delete avatars"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Grants
GRANT SELECT ON public.yard_sales_public TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.nearby_yard_sales TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.nearby_thrift_listings TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.record_location_event TO authenticated;
