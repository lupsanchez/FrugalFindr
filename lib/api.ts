import { supabase } from '@/lib/supabase';
import type { GeocodeResult } from '@/lib/types/database';

export async function geocodeAddress(query: string): Promise<GeocodeResult | null> {
  const { data, error } = await supabase.functions.invoke('geocode', {
    body: { query },
  });

  if (error || !data?.result) {
    return null;
  }

  return data.result as GeocodeResult;
}

export async function uploadImages(
  bucket: string,
  userId: string,
  uris: string[]
): Promise<string[]> {
  const paths: string[] = [];

  for (let i = 0; i < uris.length; i++) {
    const uri = uris[i];
    const ext = uri.split('.').pop()?.split('?')[0] ?? 'jpg';
    const path = `${userId}/${Date.now()}-${i}.${ext}`;

    const response = await fetch(uri);
    const blob = await response.blob();
    const arrayBuffer = await blob.arrayBuffer();

    const { error } = await supabase.storage.from(bucket).upload(path, arrayBuffer, {
      contentType: blob.type || 'image/jpeg',
      upsert: false,
    });

    if (!error) {
      paths.push(path);
    }
  }

  return paths;
}

export async function recordAnalyticsEvent(
  eventType: 'app_open' | 'sale_view' | 'directions_tap' | 'check_in',
  options?: {
    lat?: number;
    lng?: number;
    city?: string;
    state?: string;
    metadata?: Record<string, unknown>;
  }
) {
  await supabase.rpc('record_location_event', {
    p_event_type: eventType,
    p_lat: options?.lat ?? null,
    p_lng: options?.lng ?? null,
    p_city: options?.city ?? null,
    p_state: options?.state ?? null,
    p_metadata: options?.metadata ?? {},
  });
}
