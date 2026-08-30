# FrugalFindr Production Setup

## Supabase project

- **Project ref:** `nusiippzzxxtkitbeqfb`
- **API URL:** `https://nusiippzzxxtkitbeqfb.supabase.co`
- Migrations applied: `initial_schema`, `listing_functions`
- Edge functions deployed: `geocode`, `aggregate-analytics`

## Auth redirect URLs (Dashboard → Authentication → URL Configuration)

**Site URL**
```
https://frugalfindr.com
```

**Redirect URLs** (add all of these)
```
https://frugalfindr.com/**
https://app.frugalfindr.com/**
frugalfindr://**
exp://**
http://localhost:8081/**
http://localhost:3000/**
```

## Custom SMTP (Dashboard → Project Settings → Auth → SMTP)

Use a transactional provider (Resend, Postmark, or SendGrid):

| Setting | Value |
|---------|-------|
| Sender email | `noreply@frugalfindr.com` |
| Sender name | FrugalFindr |
| Host / port | From your SMTP provider |
| Username / password | SMTP credentials |

Also update Auth email templates to use FrugalFindr branding.

## Mapbox secrets (Edge Functions)

```bash
npx supabase secrets set MAPBOX_ACCESS_TOKEN=pk.your_public_or_secret_token --project-ref nusiippzzxxtkitbeqfb
```

For native builds, set `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` (or `MAPBOX_DOWNLOAD_TOKEN`) in EAS secrets — never commit secret tokens.

## DNS (frugalfindr.com)

| Record | Host | Value |
|--------|------|-------|
| A / CNAME | `@` | Marketing host (Vercel/Netlify) |
| CNAME | `app` | Expo web / app host (optional Phase 3) |
| MX / TXT | `@` | Email provider for `support@` and `noreply@` |

## OAuth providers

Enable in Supabase Auth and configure:

- **Google** — OAuth client with redirect `https://nusiippzzxxtkitbeqfb.supabase.co/auth/v1/callback`
- **Apple** — Services ID + key for Sign in with Apple (required for iOS App Store)

## Verification checklist

- [ ] Sign up with email receives confirmation (SMTP)
- [ ] Login works on web (`npx expo start --web`)
- [ ] Create yard sale via RPC
- [ ] Create thrift listing via RPC
- [ ] `nearby_yard_sales` returns rows for a published sale
- [ ] Geocode edge function returns coordinates
- [ ] Location hidden before `start_at` on public view
