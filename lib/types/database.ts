export type SubscriptionTier = 'free' | 'premium';

export type YardSaleStatus = 'draft' | 'published' | 'cancelled' | 'completed';
export type ThriftListingType = 'shop' | 'booth';
export type ThriftStatus = 'active' | 'inactive';

export interface Profile {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  home_city: string | null;
  home_state: string | null;
  subscription_tier: SubscriptionTier;
  location_analytics_opt_in: boolean;
  created_at: string;
}

export interface UserAgreement {
  id: string;
  user_id: string;
  terms_version: string;
  accepted: boolean;
  accepted_at: string | null;
  declined_at: string | null;
  created_at: string;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export interface YardSale {
  id: string;
  host_id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string | null;
  status: YardSaleStatus;
  tags: string[];
  image_paths: string[];
  neighborhood: string | null;
  intersection: string | null;
  landmark: string | null;
  location_hint: string | null;
  share_full_address: boolean;
  created_at: string;
  updated_at: string;
}

export interface YardSalePublic {
  id: string;
  host_id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  city: string;
  state: string;
  postal_code: string | null;
  tags: string[];
  image_paths: string[];
  location_visible: boolean;
  neighborhood: string | null;
  intersection: string | null;
  landmark: string | null;
  location_hint: string | null;
  share_full_address: boolean;
  display_lat: number | null;
  display_lng: number | null;
  address_line: string | null;
  distance_m: number;
}

export interface ThriftListing {
  id: string;
  owner_id: string;
  listing_type: ThriftListingType;
  name: string;
  description: string | null;
  tags: string[];
  hours_json: Record<string, string> | null;
  address_line: string;
  city: string;
  state: string;
  postal_code: string | null;
  website: string | null;
  phone: string | null;
  image_paths: string[];
  status: ThriftStatus;
  place_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ThriftListingPublic {
  id: string;
  owner_id: string;
  listing_type: ThriftListingType;
  name: string;
  description: string | null;
  tags: string[];
  hours_json: Record<string, string> | null;
  city: string;
  state: string;
  address_line: string;
  website: string | null;
  phone: string | null;
  image_paths: string[];
  lat: number;
  lng: number;
  distance_m: number;
}

export interface SubscriptionLimits {
  tier: SubscriptionTier;
  yard_sales_per_month: number;
  advance_view_days: number;
  max_thrift_listings: number;
}

export interface AnalyticsHeatmapCell {
  id: number;
  geohash: string;
  event_type: string;
  event_count: number;
  period_start: string;
  period_end: string;
}

export interface GeocodeResult {
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  lat: number;
  lng: number;
}

export interface MapPin {
  id: string;
  type: 'yard_sale' | 'thrift';
  title: string;
  lat: number;
  lng: number;
  locationVisible?: boolean;
  listingType?: ThriftListingType;
}

export interface StoreDetails {
  name: string;
  address?: string;
  phone?: string;
  website?: string;
  rating?: number;
  reviewCount?: number;
  priceLevel?: string;
  openNow?: boolean;
  hours?: string[];
  photos: Array<{
    photoName: string;
    width: number;
    height: number;
    authorAttributions?: Array<{ displayName: string; uri?: string }>;
  }>;
  reviews: Array<{
    author: string;
    authorUri?: string;
    rating: number;
    text: string;
    publishTime?: string;
    relativeTime?: string;
  }>;
  attribution: string;
}
