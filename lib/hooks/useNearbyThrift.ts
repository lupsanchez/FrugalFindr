import { useCallback, useEffect, useState } from 'react';

import { DEFAULT_RADIUS_M } from '@/lib/geo';
import { supabase } from '@/lib/supabase';
import type { ThriftListingPublic } from '@/lib/types/database';

export function useNearbyThrift(
  lat: number | null,
  lng: number | null,
  tagFilter: string[] = []
) {
  const [listings, setListings] = useState<ThriftListingPublic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchListings = useCallback(async () => {
    if (lat == null || lng == null) return;

    setLoading(true);
    setError(null);

    const { data, error: rpcError } = await supabase.rpc('nearby_thrift_listings', {
      user_lat: lat,
      user_lng: lng,
      radius_m: DEFAULT_RADIUS_M,
    });

    if (rpcError) {
      setError(rpcError.message);
      setListings([]);
    } else {
      let results = (data ?? []) as ThriftListingPublic[];
      if (tagFilter.length > 0) {
        results = results.filter((l) => l.tags.some((t) => tagFilter.includes(t)));
      }
      setListings(results);
    }

    setLoading(false);
  }, [lat, lng, tagFilter]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  return { listings, loading, error, refetch: fetchListings };
}
