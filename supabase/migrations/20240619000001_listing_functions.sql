-- Helper functions for creating listings with geography points via RPC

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
  p_status TEXT DEFAULT 'published'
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
    address_line, city, state, postal_code, tags, image_paths, status
  ) VALUES (
    auth.uid(), p_title, p_description, p_start_at, p_end_at,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_address_line, p_city, p_state, p_postal_code, p_tags, p_image_paths, p_status
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_thrift_listing(
  p_listing_type TEXT,
  p_name TEXT,
  p_description TEXT,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT,
  p_tags TEXT[],
  p_image_paths TEXT[],
  p_hours_json JSONB DEFAULT '{}',
  p_website TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL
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

  IF NOT public.check_thrift_listing_limit() THEN
    RAISE EXCEPTION 'Thrift listing limit reached for your plan';
  END IF;

  INSERT INTO public.thrift_listings (
    owner_id, listing_type, name, description, location,
    address_line, city, state, postal_code, tags, image_paths,
    hours_json, website, phone, status
  ) VALUES (
    auth.uid(), p_listing_type, p_name, p_description,
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    p_address_line, p_city, p_state, p_postal_code, p_tags, p_image_paths,
    p_hours_json, p_website, p_phone, 'active'
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_yard_sale_location(
  p_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT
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
    postal_code = p_postal_code
  WHERE id = p_id AND host_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.update_thrift_location(
  p_id UUID,
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_address_line TEXT,
  p_city TEXT,
  p_state TEXT,
  p_postal_code TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.thrift_listings SET
    location = ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    address_line = p_address_line,
    city = p_city,
    state = p_state,
    postal_code = p_postal_code
  WHERE id = p_id AND owner_id = auth.uid();
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_yard_sale TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_thrift_listing TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_yard_sale_location TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_thrift_location TO authenticated;
