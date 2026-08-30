# Soft launch playbook (one city)

## Goals (first 90 days)

- 500+ installs in launch region
- 100+ active yard sale listings
- Seed 10–20 partner hosts before paid ads
- Validate map + privacy messaging with real users

## Week −2: Host recruitment

1. Choose launch city/metro.
2. Recruit thrift shops and neighborhood hosts (Facebook groups, Nextdoor, local thrift stores).
3. Offer 60-day Premium trial via SQL (`set_subscription_tier` with `manual` provider) — see [`seed_launch_city.sql`](../supabase/seed_launch_city.sql).

## Week −1: Content seed

- Ensure weekend yard sales are posted with photos and tags.
- Verify time-gated location: pin hidden before start, visible during sale.
- Smoke-test install links on marketing site.

## Launch week

1. Soft launch to hosts + friends/family TestFlight/internal track.
2. Enable small Meta/Google ads → frugalfindr.com → store install.
3. Watch funnel in SQL:

```sql
SELECT event_name, count(*) 
FROM public.funnel_events
WHERE created_at > now() - interval '7 days'
GROUP BY 1
ORDER BY 2 DESC;
```

## Iteration

- Fix top support issues within 48h.
- Double down on channels that produce host posts (supply) before scaling shopper ads.
