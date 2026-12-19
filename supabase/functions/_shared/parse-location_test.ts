import { assertEquals } from "jsr:@std/assert@1";
import { extractLatLng } from "./parse-location.ts";

// Real PostGIS-style EWKB Point (-122.4194, 37.7749) SRID 4326
const EWKB_SF =
  "0101000020e610000050fc1873d79a5ec0d0d556ec2fe34240";

// Same point without SRID (plain WKB)
const WKB_SF = "010100000050fc1873d79a5ec0d0d556ec2fe34240";

// EWKB Point (-74.006, 40.7128) SRID 4326
const EWKB_NYC =
  "0101000020E6100000aaf1d24d628052c05e4bc8073d5b4440";

Deno.test("extractLatLng parses PostGIS hex EWKB Point (lowercase)", () => {
  const result = extractLatLng(EWKB_SF);
  assertEquals(result !== null, true);
  assertEquals(Math.abs(result!.lng - -122.4194) < 1e-6, true);
  assertEquals(Math.abs(result!.lat - 37.7749) < 1e-6, true);
});

Deno.test("extractLatLng parses PostGIS hex EWKB Point (mixed case)", () => {
  const result = extractLatLng(EWKB_NYC);
  assertEquals(result !== null, true);
  assertEquals(Math.abs(result!.lng - -74.006) < 1e-6, true);
  assertEquals(Math.abs(result!.lat - 40.7128) < 1e-6, true);
});

Deno.test("extractLatLng parses plain WKB Point without SRID", () => {
  const result = extractLatLng(WKB_SF);
  assertEquals(result !== null, true);
  assertEquals(Math.abs(result!.lng - -122.4194) < 1e-6, true);
  assertEquals(Math.abs(result!.lat - 37.7749) < 1e-6, true);
});

Deno.test("extractLatLng parses hex with \\x prefix", () => {
  const result = extractLatLng("\\x" + EWKB_SF);
  assertEquals(result !== null, true);
  assertEquals(Math.abs(result!.lng - -122.4194) < 1e-6, true);
});

Deno.test("extractLatLng parses GeoJSON Point object", () => {
  const result = extractLatLng({
    type: "Point",
    coordinates: [-122.4194, 37.7749],
  });
  assertEquals(result, { lat: 37.7749, lng: -122.4194 });
});

Deno.test("extractLatLng parses bare coordinates array object", () => {
  const result = extractLatLng({ coordinates: [-74.006, 40.7128] });
  assertEquals(result, { lat: 40.7128, lng: -74.006 });
});

Deno.test("extractLatLng returns null for null/undefined", () => {
  assertEquals(extractLatLng(null), null);
  assertEquals(extractLatLng(undefined), null);
});

Deno.test("extractLatLng returns null for empty or invalid hex", () => {
  assertEquals(extractLatLng(""), null);
  assertEquals(extractLatLng("not-hex"), null);
  assertEquals(extractLatLng("0101"), null);
  assertEquals(extractLatLng("zzzz"), null);
});

Deno.test("extractLatLng returns null for GeoJSON without coordinates", () => {
  assertEquals(extractLatLng({ type: "Point" }), null);
  assertEquals(extractLatLng({ coordinates: [] }), null);
  assertEquals(extractLatLng({ coordinates: [1] }), null);
});

Deno.test("extractLatLng returns null for out-of-range coordinates", () => {
  assertEquals(extractLatLng({ coordinates: [200, 10] }), null);
  assertEquals(extractLatLng({ coordinates: [10, 100] }), null);
});

Deno.test("extractLatLng does not fall back to (0, 0) for missing location", () => {
  // Mimics the previous bug: GeoJSON path missing → must not become (0, 0)
  assertEquals(extractLatLng(undefined), null);
  assertEquals(extractLatLng("0101000020e6100000"), null);
});
