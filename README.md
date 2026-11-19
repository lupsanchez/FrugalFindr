# FrugalFindr

Mobile and web app for thrifters to discover yard sales and thrift stores nearby.

## Stack

- **Expo (SDK 56) + expo-router** — iOS, Android, and web
- **Supabase** — Auth, Postgres + PostGIS, Storage, Edge Functions, RLS
- **Mapbox** — Maps and geocoding
- **Next.js** — Marketing site at `apps/marketing` (frugalfindr.com)
- **Stripe + RevenueCat** — Premium subscriptions

## Features

- Today's yard sales and thrift shops on map + list
- Post yard sales with images, tags, and schedules
- Privacy-first yard sale locations (visible only during sale window)
- Thrift shop/booth listings
- Freemium limits (DB-enforced)
- Report listings + account deletion
- Opt-in location analytics + product funnel events

## Quick start

```bash
npm install
cp .env.example .env   # fill Supabase + Mapbox
npx expo start --web
```

### Database migrations

After setting up Supabase, apply migrations:

```bash
# Using Supabase CLI
supabase db push

# Or apply via Supabase Dashboard SQL Editor
# Copy contents from supabase/migrations/*.sql
```

See [docs/user-agreements.md](docs/user-agreements.md) for the user agreement feature.

### Marketing site

```bash
cd apps/marketing
cp .env.example .env.local
npm install
npm run dev
```

### Native builds (required for Mapbox on device)

See [docs/eas-builds.md](docs/eas-builds.md).

```bash
npm run build:preview
```

## Documentation

| Doc | Purpose |
|-----|---------|
| [docs/production-setup.md](docs/production-setup.md) | Auth redirects, SMTP, DNS |
| [docs/eas-builds.md](docs/eas-builds.md) | EAS / TestFlight / Play |
| [docs/payments.md](docs/payments.md) | Stripe + RevenueCat secrets |
| [docs/moderation.md](docs/moderation.md) | Review listing reports |
| [docs/app-store.md](docs/app-store.md) | Store listing + privacy labels |
| [docs/soft-launch.md](docs/soft-launch.md) | One-city launch playbook |

## Freemium

| Feature | Free | Premium |
|---------|------|---------|
| Yard sales / month | 3 | 20 |
| Advance viewing | Today only | 7 days |
| Thrift listings | 1 | Unlimited |

## Edge functions

`geocode`, `aggregate-analytics`, `create-checkout`, `stripe-webhook`, `revenuecat-webhook`, `delete-account`
