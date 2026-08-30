import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MAPBOX_TOKEN = Deno.env.get("MAPBOX_ACCESS_TOKEN") ?? "";

interface GeocodeRequest {
  query: string;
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
    const { query } = (await req.json()) as GeocodeRequest;

    if (!query?.trim()) {
      return new Response(JSON.stringify({ error: "Query required" }), { status: 400 });
    }

    if (!MAPBOX_TOKEN) {
      return new Response(JSON.stringify({ error: "Mapbox token not configured" }), {
        status: 500,
      });
    }

    const url = new URL(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`
    );
    url.searchParams.set("access_token", MAPBOX_TOKEN);
    url.searchParams.set("limit", "1");
    url.searchParams.set("country", "us");

    const response = await fetch(url.toString());
    const data = await response.json();

    const feature = data.features?.[0];
    if (!feature) {
      return new Response(JSON.stringify({ result: null }), {
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    const [lng, lat] = feature.center;
    const context = feature.context ?? [];

    const getContext = (prefix: string) =>
      context.find((c: { id: string }) => c.id.startsWith(prefix))?.text ?? "";

    const result = {
      address_line: feature.address
        ? `${feature.address} ${feature.text}`
        : feature.place_name?.split(",")[0] ?? feature.text,
      city: getContext("place") || getContext("locality") || getContext("district"),
      state: getContext("region"),
      postal_code: getContext("postcode"),
      lat,
      lng,
    };

    return new Response(JSON.stringify({ result }), {
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Geocode failed" }),
      { status: 500 }
    );
  }
});
