import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GOOGLE_PLACES_API_KEY = Deno.env.get("GOOGLE_PLACES_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

interface StoreDetailsRequest {
  listingId: string;
}

interface GooglePlaceDetails {
  place_id: string;
  name: string;
  formatted_address?: string;
  formatted_phone_number?: string;
  international_phone_number?: string;
  website?: string;
  rating?: number;
  user_ratings_total?: number;
  price_level?: number;
  opening_hours?: {
    open_now?: boolean;
    weekday_text?: string[];
    periods?: Array<{
      open: { day: number; time: string };
      close?: { day: number; time: string };
    }>;
  };
  photos?: Array<{
    photo_reference: string;
    height: number;
    width: number;
  }>;
  reviews?: Array<{
    author_name: string;
    rating: number;
    text: string;
    time: number;
    relative_time_description?: string;
  }>;
}

interface NormalizedStoreDetails {
  name: string;
  address?: string;
  phone?: string;
  website?: string;
  rating?: number;
  reviewCount?: number;
  priceLevel?: number;
  openNow?: boolean;
  hours?: string[];
  photos: Array<{ url: string; width: number; height: number }>;
  reviews: Array<{
    author: string;
    rating: number;
    text: string;
    time: number;
    relativeTime?: string;
  }>;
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

    // Create Supabase client with service role
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Check cache first
    const { data: cached, error: cacheError } = await supabase
      .from("thrift_store_details_cache")
      .select("details_json, expires_at")
      .eq("thrift_listing_id", listingId)
      .single();

    if (!cacheError && cached && new Date(cached.expires_at) > new Date()) {
      console.log(`Cache hit for listing ${listingId}`);
      return new Response(JSON.stringify(cached.details_json), {
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    // Fetch thrift listing to get place_id
    const { data: listing, error: listingError } = await supabase
      .from("thrift_listings")
      .select("id, place_id, name, status")
      .eq("id", listingId)
      .single();

    if (listingError || !listing) {
      return new Response(JSON.stringify({ error: "Thrift listing not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    if (!listing.place_id) {
      return new Response(
        JSON.stringify({
          error: "No place_id associated with this listing",
          message: "This listing doesn't have external store details available yet",
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        }
      );
    }

    // Fetch from Google Places API
    const fields = [
      "place_id",
      "name",
      "formatted_address",
      "formatted_phone_number",
      "international_phone_number",
      "website",
      "rating",
      "user_ratings_total",
      "price_level",
      "opening_hours",
      "photos",
      "reviews",
    ].join(",");

    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${listing.place_id}&fields=${fields}&key=${GOOGLE_PLACES_API_KEY}`;
    console.log(`Fetching store details for place ID: ${listing.place_id}`);

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== "OK") {
      console.error("Google Places API error:", data.status, data.error_message);
      return new Response(
        JSON.stringify({
          error: `Google Places API error: ${data.status}`,
          message: data.error_message || "Unknown error",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        }
      );
    }

    if (!data.result) {
      return new Response(JSON.stringify({ error: "Store not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const placeDetails = data.result as GooglePlaceDetails;

    // Normalize and sanitize response (don't expose API key in photo URLs)
    const normalized: NormalizedStoreDetails = {
      name: placeDetails.name,
      address: placeDetails.formatted_address,
      phone: placeDetails.formatted_phone_number,
      website: placeDetails.website,
      rating: placeDetails.rating,
      reviewCount: placeDetails.user_ratings_total,
      priceLevel: placeDetails.price_level,
      openNow: placeDetails.opening_hours?.open_now,
      hours: placeDetails.opening_hours?.weekday_text,
      photos: (placeDetails.photos?.slice(0, 10) || []).map((photo) => ({
        url: `https://maps.googleapis.com/maps/api/place/photo?maxwidth=800&photo_reference=${photo.photo_reference}&key=${GOOGLE_PLACES_API_KEY}`,
        width: photo.width,
        height: photo.height,
      })),
      reviews: (placeDetails.reviews?.slice(0, 5) || []).map((review) => ({
        author: review.author_name,
        rating: review.rating,
        text: review.text,
        time: review.time,
        relativeTime: review.relative_time_description,
      })),
    };

    // Cache the result
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

    await supabase.from("thrift_store_details_cache").upsert(
      {
        thrift_listing_id: listingId,
        place_id: listing.place_id,
        provider: "google_places",
        details_json: normalized,
        fetched_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      },
      { onConflict: "thrift_listing_id" }
    );

    console.log(`Successfully fetched and cached details for: ${placeDetails.name}`);

    return new Response(JSON.stringify(normalized), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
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
