# Moderation workflow

## Report flow

Users tap **Report listing** on yard sale / thrift detail screens.
Reports land in `public.listing_reports` with status `open`.

## Review in Supabase (MVP)

SQL editor / Table Editor:

```sql
SELECT *
FROM public.listing_reports
WHERE status = 'open'
ORDER BY created_at DESC;
```

### Dismiss

```sql
UPDATE public.listing_reports
SET status = 'dismissed', reviewed_at = now()
WHERE id = '<report_id>';
```

### Hide listing (flag)

```sql
-- Yard sale
UPDATE public.yard_sales
SET is_flagged = true, status = 'cancelled'
WHERE id = '<listing_id>';

UPDATE public.listing_reports
SET status = 'actioned', reviewed_at = now()
WHERE listing_id = '<listing_id>';

-- Thrift
UPDATE public.thrift_listings
SET is_flagged = true, status = 'inactive'
WHERE id = '<listing_id>';
```

## Later improvement

Add an admin dashboard or filter `is_flagged` out of `nearby_*` RPCs once moderation volume grows.
