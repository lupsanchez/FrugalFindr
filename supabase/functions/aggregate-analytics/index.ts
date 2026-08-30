import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  const periodEnd = new Date();
  const periodStart = new Date();
  periodStart.setDate(periodStart.getDate() - 7);

  const { data: events, error } = await supabase
    .from("location_events")
    .select("event_type, geohash, city")
    .gte("created_at", periodStart.toISOString())
    .lte("created_at", periodEnd.toISOString());

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const aggregates = new Map<string, number>();

  for (const event of events ?? []) {
    const key = `${event.geohash ?? event.city ?? "unknown"}:${event.event_type}`;
    aggregates.set(key, (aggregates.get(key) ?? 0) + 1);
  }

  const rows = Array.from(aggregates.entries()).map(([key, count]) => {
    const [geohash, event_type] = key.split(":");
    return {
      geohash,
      event_type,
      event_count: count,
      period_start: periodStart.toISOString().split("T")[0],
      period_end: periodEnd.toISOString().split("T")[0],
    };
  });

  if (rows.length > 0) {
    await supabase.from("analytics_heatmap_cells").upsert(rows, {
      onConflict: "geohash,event_type,period_start",
    });
  }

  return new Response(
    JSON.stringify({ aggregated: rows.length, period_start: periodStart, period_end: periodEnd }),
    { headers: { "Content-Type": "application/json" } }
  );
});
