import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';

import { DEFAULT_RADIUS_M } from '@/lib/geo';
import { supabase } from '@/lib/supabase';
import type { YardSalePublic } from '@/lib/types/database';

export function useNearbyYardSales(
  lat: number | null,
  lng: number | null,
  filterDate: Date = new Date(),
  tagFilter: string[] = []
) {
  const [sales, setSales] = useState<YardSalePublic[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSales = useCallback(async () => {
    if (lat == null || lng == null) return;

    setLoading(true);
    setError(null);

    const { data, error: rpcError } = await supabase.rpc('nearby_yard_sales', {
      user_lat: lat,
      user_lng: lng,
      radius_m: DEFAULT_RADIUS_M,
      filter_date: format(filterDate, 'yyyy-MM-dd'),
    });

    if (rpcError) {
      setError(rpcError.message);
      setSales([]);
    } else {
      let results = (data ?? []) as YardSalePublic[];
      if (tagFilter.length > 0) {
        results = results.filter((s) => s.tags.some((t) => tagFilter.includes(t)));
      }
      setSales(results);
    }

    setLoading(false);
  }, [lat, lng, filterDate, tagFilter]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  return { sales, loading, error, refetch: fetchSales };
}
