# Payments setup (Stripe + RevenueCat)

## Stripe (web)

1. Create a Product **FrugalFindr Premium** with a monthly Price (e.g. $6.99).
2. Copy Price ID → set secret `STRIPE_PRICE_ID_PREMIUM`.
3. Set secrets on the Supabase project:

```bash
npx supabase secrets set \
  STRIPE_SECRET_KEY=sk_live_... \
  STRIPE_WEBHOOK_SECRET=whsec_... \
  STRIPE_PRICE_ID_PREMIUM=price_... \
  SITE_URL=https://frugalfindr.com \
  --project-ref nusiippzzxxtkitbeqfb
```

4. Stripe Dashboard → Webhooks → endpoint:
   `https://nusiippzzxxtkitbeqfb.supabase.co/functions/v1/stripe-webhook`
   Events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`

5. App: Profile / Upgrade → **Subscribe with Stripe** calls `create-checkout`.

## RevenueCat (iOS / Android)

1. Create RevenueCat project and link App Store + Play products (`premium_monthly`).
2. Entitlement: `premium`
3. Webhook → `https://nusiippzzxxtkitbeqfb.supabase.co/functions/v1/revenuecat-webhook`
   Authorization: `Bearer <REVENUECAT_WEBHOOK_SECRET>`
4. Set secrets:

```bash
npx supabase secrets set REVENUECAT_WEBHOOK_SECRET=your_secret --project-ref nusiippzzxxtkitbeqfb
```

5. App env:

```
EXPO_PUBLIC_REVENUECAT_IOS_KEY=appl_...
EXPO_PUBLIC_REVENUECAT_ANDROID_KEY=goog_...
```

6. Install native module in a development build:

```bash
npx expo install react-native-purchases
```

Both providers call `set_subscription_tier` so `profiles.subscription_tier` stays the source of truth for RLS limits.
