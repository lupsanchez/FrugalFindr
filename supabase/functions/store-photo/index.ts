import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { checkRateLimit, getUserIdFromRequest } from "../_shared/rate-limit.ts";

const GOOGLE_PLACES_API_KEY = Deno.env.get("GOOGLE_PLACES_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const PHOTO_NAME_PATTERN = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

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
      return new Response("API key not configured", { status: 500 });
    }

    const url = new URL(req.url);
    const photoName = url.searchParams.get("photo");
    const listingId = url.searchParams.get("listingId");
    const maxWidthStr = url.searchParams.get("maxWidth") || "800";

    if (!photoName || !listingId) {
      return new Response("Missing photo or listingId parameter", { status: 400 });
    }

    if (!PHOTO_NAME_PATTERN.test(photoName)) {
      return new Response("Invalid photo name format", { status: 400 });
    }

    const maxWidth = parseInt(maxWidthStr, 10);
    if (!Number.isFinite(maxWidth) || maxWidth < 50 || maxWidth > 4800) {
      return new Response("Invalid maxWidth (must be 50-4800)", { status: 400 });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const userId = getUserIdFromRequest(req);
    const rateLimitResult = await checkRateLimit(supabase, "store-photo", req, userId);

    if (!rateLimitResult.allowed) {
      return new Response("Rate limit exceeded. Try again in a minute.", {
        status: 429,
        headers: {
          "Retry-After": String(rateLimitResult.retryAfter || 60),
        },
      });
    }

    const { data: listing } = await supabase
      .from("thrift_listings")
      .select("place_id, status")
      .eq("id", listingId)
      .single();

    if (!listing || listing.status !== "active") {
      return new Response("Listing not found or inactive", { status: 404 });
    }

    if (!listing.place_id) {
      return new Response("Listing has no place_id", { status: 404 });
    }

    const placeIdFromPhoto = photoName.split("/")[1];
    if (placeIdFromPhoto !== listing.place_id) {
      return new Response("Photo does not belong to this listing", { status: 403 });
    }

    const photoUrl = `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${maxWidth}&key=${GOOGLE_PLACES_API_KEY}`;

    const photoResponse = await fetch(photoUrl);

    if (!photoResponse.ok) {
      console.error("Photo fetch failed:", photoResponse.status);
      return new Response("Photo not found", { status: 404 });
    }

    const contentType = photoResponse.headers.get("content-type") || "image/jpeg";
    const imageData = await photoResponse.arrayBuffer();

    return new Response(imageData, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    console.error("Error proxying photo:", err);
    return new Response("Failed to fetch photo", { status: 500 });
  }
});
