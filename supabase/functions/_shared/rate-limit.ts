import { createClient } from "jsr:@supabase/supabase-js@2";

const REQUESTS_PER_MINUTE = 10;

export async function checkRateLimit(
  supabase: ReturnType<typeof createClient>,
  endpoint: string,
  req: Request,
  userId?: string
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const clientKey = userId || getClientKey(req);
  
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
    if (existing.request_count >= REQUESTS_PER_MINUTE) {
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
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const ips = forwarded.split(",").map((ip) => ip.trim());
    return ips[ips.length - 1];
  }
  
  const realIp = req.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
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

export function getUserIdFromRequest(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  try {
    const token = authHeader.substring(7);
    const parts = token.split(".");
    if (parts.length !== 3) {
      return null;
    }
    
    const payload = JSON.parse(atob(parts[1]));
    return payload.sub || null;
  } catch {
    return null;
  }
}
