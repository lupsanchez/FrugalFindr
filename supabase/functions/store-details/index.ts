import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GOOGLE_PLACES_API_KEY = Deno.env.get("GOOGLE_PLACES_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const REQUESTS_PER_MINUTE = 10;

interface StoreDetailsRequest {
  listingId: string;
}

interface PlacesNewDetail {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  internationalPhoneNumber?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  currentOpeningHours?: {
    openNow?: boolean;
    weekdayDescriptions?: string[];
  };
  photos?: Array<{
    name: string;
    widthPx: number;
    heightPx: number;
  }>;
  reviews?: Array<{
    name: string;
    relativePublishTimeDescription?: string;
    rating?: number;
    text?: { text: string };
    authorAttribution?: {
      displayName: string;
      uri?: string;
      photoUri?: string;
    };
    publishTime?: string;
  }>;
  location?: {
    latitude: number;
    longitude: number;
  };
}

interface NormalizedStoreDetails {
  name: string;
  address?: string;
  phone?: string;
  website?: string;
  rating?: number;
  reviewCount?: number;
  priceLevel?: string;
  openNow?: boolean;
  hours?: string[];
  photos: Array<{ photoName: string; width: number; height: number }>;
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

async function checkRateLimit(
  supabase: ReturnType<typeof createClient>,
  endpoint: string,
  clientKey: string
): Promise<boolean> {
  const now = new Date();
  const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());

  const { data: existing } = await supabase
    .from("edge_function_rate_limits")
    .select("request_count")
    .eq("endpoint", endpoint)
    .eq("client_key", clientKey)
    .eq("window_start", windowStart.toISOString())
    .single();

  if (existing) {
    if (existing.request_count >= REQUESTS_PER_MINUTE) {
      return false;
    }
    await supabase
      .from("edge_function_rate_limits")
      .update({ request_count: existing.request_count + 1 })
      .eq("endpoint", endpoint)
      .eq("client_key", clientKey)
      .eq("window_start", windowStart.toISOString());
  } else {
    await supabase.from("edge_function_rate_limits").insert({
      endpoint,
      client_key: clientKey,
      request_count: 1,
      window_start: windowStart.toISOString(),
    });
  }

  return true;
}

function getClientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  return "unknown";
}

async function lookupPlaceId(
  supabase: ReturnType<typeof createClient>,
  listingId: string,
  name: string,
  address: string,
  city: string,
  state: string,
  lat: number,
  lng: number
): Promise<string | null> {
  const query = `${name}, ${address}, ${city}, ${state}`;
  const url = "https://places.googleapis.com/v1/places:searchText";

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
      "X-Goog-FieldMask": "places.id,places.displayName,places.location",
    },
    body: JSON.stringify({
      textQuery: query,
      locationBias: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 100,
        },
      },
    }),
  });

  if (!response.ok) {
    console.error("Text Search failed:", response.status, await response.text());
    return null;
  }

  const data = await response.json();
  const places = data.places || [];

  if (places.length === 0) {
    return null;
  }

  const topResult = places[0];
  const distance = Math.sqrt(
    Math.pow((topResult.location.latitude - lat) * 111000, 2) +
      Math.pow((topResult.location.longitude - lng) * 111000, 2)
  );

  if (distance > 200) {
    console.log(`Place match too far: ${distance}m`);
    return null;
  }

  const placeId = topResult.id;
  await supabase.from("thrift_listings").update({ place_id: placeId }).eq("id", listingId);

  console.log(`Stored place_id ${placeId} for listing ${listingId}`);
  return placeId;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    if (!GOOGLE_PLACES_API_KEY) {
      return new Response(JSON.stringify({ error: "Google Places API key not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const { listingId } = (await req.json()) as StoreDetailsRequest;

    if (!listingId?.trim()) {
      return new Response(JSON.stringify({ error: "listingId is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const clientKey = getClientKey(req);
    const allowed = await checkRateLimit(supabase, "store-details", clientKey);

    if (!allowed) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again in a minute." }), {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Retry-After": "60",
        },
      });
    }

    const { data: listing, error: listingError } = await supabase
      .from("thrift_listings")
      .select("id, place_id, name, address_line, city, state, status")
      .eq("id", listingId)
      .single();

    if (listingError || !listing) {
      return new Response(JSON.stringify({ error: "Thrift listing not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    let placeId = listing.place_id;

    if (!placeId) {
      const { data: fullListing } = await supabase
        .from("thrift_listings")
        .select("*")
        .eq("id", listingId)
        .single();

      if (fullListing) {
        const lat = fullListing.location?.coordinates?.[1] ?? 0;
        const lng = fullListing.location?.coordinates?.[0] ?? 0;

        placeId = await lookupPlaceId(
          supabase,
          listingId,
          fullListing.name,
          fullListing.address_line,
          fullListing.city,
          fullListing.state,
          lat,
          lng
        );
      }

      if (!placeId) {
        return new Response(
          JSON.stringify({
            error: "No place_id found",
            message: "Store details unavailable for this listing",
          }),
          {
            status: 404,
            headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
          }
        );
      }
    }

    const fieldMask = [
      "id",
      "displayName",
      "formattedAddress",
      "internationalPhoneNumber",
      "nationalPhoneNumber",
      "websiteUri",
      "rating",
      "userRatingCount",
      "priceLevel",
      "currentOpeningHours",
      "photos",
      "reviews",
    ].join(",");

    const detailsUrl = `https://places.googleapis.com/v1/places/${placeId}`;
    const detailsResponse = await fetch(detailsUrl, {
      headers: {
        "X-Goog-Api-Key": GOOGLE_PLACES_API_KEY,
        "X-Goog-FieldMask": fieldMask,
      },
    });

    if (!detailsResponse.ok) {
      console.error("Places API (New) error:", detailsResponse.status, await detailsResponse.text());
      return new Response(
        JSON.stringify({
          error: `Places API error: ${detailsResponse.status}`,
          message: "Failed to fetch store details",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        }
      );
    }

    const placeDetails = (await detailsResponse.json()) as PlacesNewDetail;

    const normalized: NormalizedStoreDetails = {
      name: placeDetails.displayName?.text || listing.name,
      address: placeDetails.formattedAddress,
      phone: placeDetails.nationalPhoneNumber || placeDetails.internationalPhoneNumber,
      website: placeDetails.websiteUri,
      rating: placeDetails.rating,
      reviewCount: placeDetails.userRatingCount,
      priceLevel: placeDetails.priceLevel,
      openNow: placeDetails.currentOpeningHours?.openNow,
      hours: placeDetails.currentOpeningHours?.weekdayDescriptions,
      photos: (placeDetails.photos?.slice(0, 10) || []).map((photo) => ({
        photoName: photo.name,
        width: photo.widthPx,
        height: photo.heightPx,
      })),
      reviews: (placeDetails.reviews?.slice(0, 5) || []).map((review) => ({
        author: review.authorAttribution?.displayName || "Anonymous",
        authorUri: review.authorAttribution?.uri,
        rating: review.rating || 0,
        text: review.text?.text || "",
        publishTime: review.publishTime,
        relativeTime: review.relativePublishTimeDescription,
      })),
      attribution: "Powered by Google",
    };

    console.log(`Successfully fetched details for: ${placeDetails.displayName?.text}`);

    return new Response(JSON.stringify(normalized), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    console.error("Error fetching store details:", err);
    return new Response(
      JSON.stringify({
        error: "Failed to fetch store details",
        message: err instanceof Error ? err.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      }
    );
  }
});
