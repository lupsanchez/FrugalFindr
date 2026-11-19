import { createClient } from "jsr:@supabase/supabase-js@2";

// Per-endpoint rate limits (requests per minute)
const RATE_LIMITS: Record<string, number> = {
  "store-details": 30,  // ~30 store views per minute
  "store-photo": 120,   // ~12 stores × 10 photos each per minute
};

export async function checkRateLimit(
  supabase: ReturnType<typeof createClient>,
  endpoint: string,
  req: Request
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const clientKey = getClientKey(req);
  const limit = RATE_LIMITS[endpoint] || 10;
  
  const now = new Date();
  const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());

  await cleanupExpiredRateLimits(supabase, windowStart);

  const { data: existing } = await supabase
    .from("edge_function_rate_limits")
    .select("request_count")
    .eq("endpoint", endpoint)
    .eq("client_key", clientKey)
    .eq("window_start", windowStart.toISOString())
    .single();

  if (existing) {
    if (existing.request_count >= limit) {
      return { allowed: false, retryAfter: 60 };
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

  return { allowed: true };
}

function getClientKey(req: Request): string {
  // Supabase Functions run on Deno Deploy behind Cloudflare.
  // Based on Deno Deploy docs (https://docs.deno.com/deploy/api/runtime-headers)
  // and standard Cloudflare behavior, cf-connecting-ip is the most reliable.
  // Fallback to x-real-ip, then x-forwarded-for (taking the first/leftmost client IP).
  
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) {
    return cfIp;
  }
  
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }
  
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const ips = forwarded.split(",").map((ip) => ip.trim());
    return ips[0]; // Leftmost (original client IP)
  }
  
  return "unknown";
}

async function cleanupExpiredRateLimits(
  supabase: ReturnType<typeof createClient>,
  currentWindow: Date
): Promise<void> {
  const cutoff = new Date(currentWindow.getTime() - 5 * 60 * 1000);
  
  await supabase
    .from("edge_function_rate_limits")
    .delete()
    .lt("window_start", cutoff.toISOString());
}
