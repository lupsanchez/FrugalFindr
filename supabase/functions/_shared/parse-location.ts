/** Lat/lng pair extracted from a PostGIS / GeoJSON location value. */
export interface LatLng {
  lat: number;
  lng: number;
}

const EWKB_SRID_FLAG = 0x20000000;
const WKB_POINT_TYPE = 1;

/**
 * Extract latitude/longitude from a thrift_listings.location value as returned
 * by PostgREST / Supabase.
 *
 * Supports:
 * - PostGIS hex EWKB / WKB Point strings (typical PostgREST geography response)
 * - GeoJSON Point objects (`{ type: "Point", coordinates: [lng, lat] }`)
 * - Bare `{ coordinates: [lng, lat] }` objects
 *
 * Returns null for missing, invalid, or unsupported values — never (0, 0).
 */
export function extractLatLng(location: unknown): LatLng | null {
  if (location == null) {
    return null;
  }

  if (typeof location === "string") {
    return parseHexWkbPoint(location);
  }

  if (typeof location === "object") {
    return parseGeoJsonLikePoint(location as Record<string, unknown>);
  }

  return null;
}

function parseGeoJsonLikePoint(obj: Record<string, unknown>): LatLng | null {
  const coords = obj.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) {
    return null;
  }

  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  return finiteLatLng(lat, lng);
}

/**
 * Parse a PostGIS hex-encoded WKB or EWKB Point.
 * Layout (little-endian typical):
 *   byteOrder (1) | type[+SRID flag] (4) | [srid (4)] | x/lng (8) | y/lat (8)
 */
function parseHexWkbPoint(hex: string): LatLng | null {
  const normalized = hex.trim().replace(/^\\x/i, "");
  if (!/^[0-9a-fA-F]+$/.test(normalized) || normalized.length < 42) {
    // Minimum WKB Point without SRID: 1+4+8+8 = 21 bytes = 42 hex chars
    return null;
  }

  let bytes: Uint8Array;
  try {
    bytes = hexToBytes(normalized);
  } catch {
    return null;
  }

  if (bytes.length < 21) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const littleEndian = view.getUint8(0) === 1;
  // XDR (big-endian) is rare from PostGIS; still honor the byte-order flag.
  if (view.getUint8(0) !== 0 && view.getUint8(0) !== 1) {
    return null;
  }

  const typeWord = view.getUint32(1, littleEndian);
  const geomType = typeWord & 0xff;
  if (geomType !== WKB_POINT_TYPE) {
    return null;
  }

  let offset = 5;
  if ((typeWord & EWKB_SRID_FLAG) !== 0) {
    if (bytes.length < 25) {
      return null;
    }
    offset += 4; // skip SRID
  }

  if (bytes.length < offset + 16) {
    return null;
  }

  const lng = view.getFloat64(offset, littleEndian);
  const lat = view.getFloat64(offset + 8, littleEndian);
  return finiteLatLng(lat, lng);
}

function finiteLatLng(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null;
  }
  return { lat, lng };
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error("odd hex length");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}
