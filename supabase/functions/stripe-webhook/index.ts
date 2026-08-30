import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.25.0?target=deno";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", {
  apiVersion: "2023-10-16",
  httpClient: Stripe.createFetchHttpClient(),
});

Deno.serve(async (req) => {
  const signature = req.headers.get("stripe-signature");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

  if (!signature || !webhookSecret) {
    return new Response("Webhook misconfigured", { status: 400 });
  }

  const body = await req.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    return new Response(
      `Webhook signature verification failed: ${err instanceof Error ? err.message : "error"}`,
      { status: 400 }
    );
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const setTier = async (
    userId: string,
    tier: "free" | "premium",
    status: string,
    customerId?: string | null,
    subscriptionId?: string | null,
    periodEnd?: number | null
  ) => {
    await supabase.rpc("set_subscription_tier", {
      p_user_id: userId,
      p_tier: tier,
      p_provider: "stripe",
      p_customer_id: customerId ?? null,
      p_subscription_id: subscriptionId ?? null,
      p_status: status,
      p_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    });
  };

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = session.metadata?.supabase_user_id;
        if (userId) {
          await setTier(
            userId,
            "premium",
            "active",
            typeof session.customer === "string" ? session.customer : null,
            typeof session.subscription === "string" ? session.subscription : null
          );
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const userId = sub.metadata?.supabase_user_id;
        if (userId) {
          const active = ["active", "trialing"].includes(sub.status);
          await setTier(
            userId,
            active ? "premium" : "free",
            sub.status,
            typeof sub.customer === "string" ? sub.customer : null,
            sub.id,
            sub.current_period_end
          );
        }
        break;
      }
      default:
        break;
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Handler failed" }),
      { status: 500 }
    );
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
