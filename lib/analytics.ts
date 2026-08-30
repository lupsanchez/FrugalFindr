import { supabase } from '@/lib/supabase';

export type FunnelEventName =
  | 'app_open'
  | 'signup'
  | 'login'
  | 'first_search'
  | 'sale_view'
  | 'listing_created'
  | 'upgrade_tap'
  | 'upgrade_success'
  | 'report_submitted';

export async function trackFunnel(
  eventName: FunnelEventName,
  properties: Record<string, unknown> = {}
) {
  try {
    await supabase.rpc('track_funnel_event', {
      p_event_name: eventName,
      p_properties: properties,
    });
  } catch {
    // Non-blocking analytics
  }
}
