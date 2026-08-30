import type { MapPin, ThriftListingPublic, YardSalePublic } from '@/lib/types/database';

const EARTH_RADIUS_M = 6371000;

export function metersToMiles(meters: number): number {
  return meters / 1609.34;
}

export function formatDistance(meters: number): string {
  const miles = metersToMiles(meters);
  if (miles < 0.1) return 'Nearby';
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

export function haversineDistanceM(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export function yardSalesToMapPins(sales: YardSalePublic[]): MapPin[] {
  return sales
    .filter((s) => s.display_lat != null && s.display_lng != null)
    .map((s) => ({
      id: s.id,
      type: 'yard_sale' as const,
      title: s.title,
      lat: s.display_lat!,
      lng: s.display_lng!,
      locationVisible: s.location_visible,
    }));
}

export function thriftListingsToMapPins(listings: ThriftListingPublic[]): MapPin[] {
  return listings.map((l) => ({
    id: l.id,
    type: 'thrift' as const,
    title: l.name,
    lat: l.lat,
    lng: l.lng,
    listingType: l.listing_type,
  }));
}

export function roundCoordinate(value: number, precision = 2): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

export const DEFAULT_REGION = {
  latitude: 39.8283,
  longitude: -98.5795,
  latitudeDelta: 20,
  longitudeDelta: 20,
};

export const DEFAULT_RADIUS_M = 50000;
