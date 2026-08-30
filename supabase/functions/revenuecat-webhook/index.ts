import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

/**
 * RevenueCat webhook → sync profiles.subscription_tier
 * Configure in RevenueCat dashboard → Integrations → Webhooks
 */
Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization");
  const expected = Deno.env.get("REVENUECAT_WEBHOOK_SECRET");
  if (expected && auth !== `Bearer ${expected}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const payload = await req.json();
  const event = payload?.event;
  const appUserId = event?.app_user_id as string | undefined;
  const type = event?.type as string | undefined;

  if (!appUserId || !type) {
    return new Response(JSON.stringify({ ignored: true }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const entitlementActive = [
    "INITIAL_PURCHASE",
    "RENEWAL",
    "UNCANCELLATION",
    "PRODUCT_CHANGE",
  ].includes(type);

  const entitlementInactive = [
    "CANCELLATION",
    "EXPIRATION",
    "BILLING_ISSUE",
  ].includes(type);

  if (!entitlementActive && !entitlementInactive) {
    return new Response(JSON.stringify({ ignored: type }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  await supabase.rpc("set_subscription_tier", {
    p_user_id: appUserId,
    p_tier: entitlementActive ? "premium" : "free",
    p_provider: "revenuecat",
    p_customer_id: event?.original_app_user_id ?? null,
    p_subscription_id: event?.product_id ?? null,
    p_status: entitlementActive ? "active" : "canceled",
    p_period_end: event?.expiration_at_ms
      ? new Date(event.expiration_at_ms).toISOString()
      : null,
  });

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
