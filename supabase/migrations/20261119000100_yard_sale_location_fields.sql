-- Add richer location fields to yard_sales table
-- These fields support time-gated privacy: hints visible before sale opens, full address after
-- Migration timestamp after 20260729000000_trust_payments_analytics.sql and 20261119000000 (user-agreements branch)

ALTER TABLE public.yard_sales
  ADD COLUMN IF NOT EXISTS neighborhood TEXT,
  ADD COLUMN IF NOT EXISTS intersection TEXT,
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS location_hint TEXT,
  ADD COLUMN IF NOT EXISTS share_full_address BOOLEAN NOT NULL DEFAULT true;

-- Update the public view to respect privacy for new fields
-- Must drop and recreate to add columns
DROP VIEW IF EXISTS public.yard_sales_public;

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
  -- Location hints are always visible (privacy friendly)
  ys.neighborhood,
  ys.intersection,
  ys.landmark,
  ys.location_hint,
  -- Exact location only when sale is open AND host allows full address sharing
  CASE
    WHEN now() >= ys.start_at AND now() <= ys.end_at AND ys.share_full_address THEN ys.location
    ELSE NULL
  END AS display_location,
  CASE
    WHEN now() >= ys.start_at AND now() <= ys.end_at AND ys.share_full_address THEN ys.address_line
    ELSE NULL
  END AS address_line,
  ys.share_full_address
FROM public.yard_sales ys
WHERE ys.status = 'published'
  AND ys.end_at >= now();

-- Re-grant SELECT on view (lost by DROP VIEW)
GRANT SELECT ON public.yard_sales_public TO authenticated, anon;

-- Update nearby_yard_sales RPC to return new fields
-- Must drop first because return type changed (cannot CREATE OR REPLACE with different RETURNS TABLE)
DROP FUNCTION IF EXISTS public.nearby_yard_sales(
  DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DATE
);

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
  neighborhood TEXT,
  intersection TEXT,
  landmark TEXT,
  location_hint TEXT,
  share_full_address BOOLEAN,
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
    ysp.neighborhood,
    ysp.intersection,
    ysp.landmark,
    ysp.location_hint,
    ysp.share_full_address,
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

-- Re-grant execute on nearby_yard_sales (lost by DROP FUNCTION)
REVOKE ALL ON FUNCTION public.nearby_yard_sales(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nearby_yard_sales(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DATE) TO authenticated, anon;

-- Drop old create_yard_sale signature (added optional params creates a new overload)
DROP FUNCTION IF EXISTS public.create_yard_sale(
  TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, DOUBLE PRECISION, DOUBLE PRECISION,
  TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT[], TEXT
);

-- Update create_yard_sale to accept new fields
CREATE OR REPLACE FUNCTION public.create_yard_sale(
  p_title TEXT,
  p_description TEXT,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_tags TEXT[],
  p_image_paths TEXT[],
  p_status TEXT DEFAULT 'published',
  p_neighborhood TEXT DEFAULT NULL,
  p_intersection TEXT DEFAULT NULL,
  p_landmark TEXT DEFAULT NULL,
  p_location_hint TEXT DEFAULT NULL,
  p_share_full_address BOOLEAN DEFAULT true
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT public.check_yard_sale_monthly_limit() THEN
    RAISE EXCEPTION 'Monthly yard sale limit reached for your plan';
  END IF;

  INSERT INTO public.yard_sales (
    host_id, title, description, start_at, end_at, location,
    address_line, city, state, postal_code, tags, image_paths, status,
    neighborhood, intersection, landmark, location_hint, share_full_address
  ) VALUES (
    auth.uid(), p_title, p_description, p_start_at, p_end_at,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_address_line, p_city, p_state, p_postal_code, p_tags, p_image_paths, p_status,
    p_neighborhood, p_intersection, p_landmark, p_location_hint, p_share_full_address
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

-- Drop old update_yard_sale_location signature (added optional params creates a new overload)
DROP FUNCTION IF EXISTS public.update_yard_sale_location(
  UUID, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, TEXT, TEXT
);

-- Update update_yard_sale_location to accept new fields
-- Uses NULL to mean "leave unchanged" and empty string to mean "clear"
CREATE OR REPLACE FUNCTION public.update_yard_sale_location(
  p_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_neighborhood TEXT DEFAULT NULL,
  p_intersection TEXT DEFAULT NULL,
  p_landmark TEXT DEFAULT NULL,
  p_location_hint TEXT DEFAULT NULL,
  p_share_full_address BOOLEAN DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.yard_sales SET
    location = ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    address_line = p_address_line,
    city = p_city,
    state = p_state,
    postal_code = p_postal_code,
    -- For hint fields: NULL param means "leave unchanged", empty string means "clear"
    neighborhood = CASE WHEN p_neighborhood IS NOT NULL THEN NULLIF(trim(p_neighborhood), '') ELSE neighborhood END,
    intersection = CASE WHEN p_intersection IS NOT NULL THEN NULLIF(trim(p_intersection), '') ELSE intersection END,
    landmark = CASE WHEN p_landmark IS NOT NULL THEN NULLIF(trim(p_landmark), '') ELSE landmark END,
    location_hint = CASE WHEN p_location_hint IS NOT NULL THEN NULLIF(trim(p_location_hint), '') ELSE location_hint END,
    share_full_address = COALESCE(p_share_full_address, share_full_address)
  WHERE id = p_id AND host_id = auth.uid();
END;
$$;

-- Re-apply grants after dropping and recreating functions
-- Revoke from PUBLIC/anon first to ensure least privilege, then grant only to authenticated
REVOKE ALL ON FUNCTION public.create_yard_sale(
  TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, DOUBLE PRECISION, DOUBLE PRECISION,
  TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT[], TEXT,
  TEXT, TEXT, TEXT, TEXT, BOOLEAN
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_yard_sale(
  TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, DOUBLE PRECISION, DOUBLE PRECISION,
  TEXT, TEXT, TEXT, TEXT, TEXT[], TEXT[], TEXT,
  TEXT, TEXT, TEXT, TEXT, BOOLEAN
) TO authenticated;

REVOKE ALL ON FUNCTION public.update_yard_sale_location(
  UUID, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, TEXT, TEXT,
  TEXT, TEXT, TEXT, TEXT, BOOLEAN
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_yard_sale_location(
  UUID, DOUBLE PRECISION, DOUBLE PRECISION, TEXT, TEXT, TEXT, TEXT,
  TEXT, TEXT, TEXT, TEXT, BOOLEAN
) TO authenticated;
