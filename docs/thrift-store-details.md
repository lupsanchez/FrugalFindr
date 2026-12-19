# Thrift Store Details

This feature adds rich external store details (hours, photos, reviews, rating) to thrift listings via Supabase Edge Functions that fetch data from Google Places API (New).

## Architecture

- **Database**: `thrift_listings.place_id` links a listing to a Google Place
- **Edge Functions**:
  - `store-details`: Fetches Place Details from Google Places API (New)
  - `store-photo`: Proxies photo requests server-side (never exposes API key to client)
- **Rate Limiting**: `edge_function_rate_limits` table tracks requests per IP per minute
- **UI**: `app/thrift/[id].tsx` displays enriched details with proper Google attribution

## Google Maps Platform Terms Compliance

Per the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms) (Section 3.2.3) and [Places API Policies](https://developers.google.com/maps/documentation/places/web-service/policies):

1. **Place IDs**: May be stored indefinitely ✅ (stored in `thrift_listings.place_id`)
2. **Other Places content** (hours, reviews, ratings, photos): Must not be persistently cached beyond permitted uses ❌
   - We use HTTP `Cache-Control: public, max-age=3600` (1 hour) on the edge function response for cost optimization
   - We do NOT store Places content in a database table
   - Browsers and CDNs may cache per the response headers (permitted client-side caching)
3. **Attribution**: "Powered by Google" displayed below reviews ✅
4. **Review author attribution**: Author name with link when available ✅
5. **Photo author attribution**: Photo author name (with link when available) overlaid on each photo ✅

**Cost Management**: Since we can't persistently cache, we rely on:
- HTTP Cache-Control headers (1-hour client/CDN cache)
- Rate limiting (10 requests/minute per IP for anonymous users)
- Automatic place_id lookup to reduce manual data entry

## Setup

### 1. Database Migration

Apply the migration to add the `place_id` column and rate limit table:

```bash
supabase db push
```

This creates:
- `thrift_listings.place_id` column (nullable TEXT)
- `edge_function_rate_limits` table for abuse protection (service role only)
- Indexes for performance

### 2. Configure Google Places API (New) Key

The API key is stored as a Supabase function secret (never committed to the repo):

```bash
supabase secrets set GOOGLE_PLACES_API_KEY=your_actual_api_key_here
```

**Getting an API Key:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Enable **"Places API (new)"** (NOT the legacy "Places API")
   - Legacy endpoint (`maps/api/place/details/json`) can't be enabled on new projects
3. Create an API key
4. Restrict it to "Places API (new)" only for security
5. Note: The new API uses `places.googleapis.com` endpoints, not `maps.googleapis.com`

### 3. Deploy Edge Functions

Both functions have JWT verification disabled (configured in `supabase/config.toml`) to support anonymous access and `<Image>` tags without Authorization headers. Deploy with:

```bash
supabase functions deploy store-details --no-verify-jwt
supabase functions deploy store-photo --no-verify-jwt
```

Security is enforced via:
- Input validation (strict regex on photo names, place_id verification)
- Rate limiting (10 req/min per IP or user ID)
- Database checks (listing must exist and be active)

### 4. How Place IDs Are Populated

**Automatic Lookup** (recommended): When a user views a listing without a `place_id`, the `store-details` function:
1. Calls Places Text Search (New) with the listing's name + address
2. Validates the match is within 200 meters of the listing's location
3. Stores the `place_id` in the database (service role write)
4. Returns the details

**Manual SQL Update** (optional, for testing):
```sql
UPDATE thrift_listings
SET place_id = 'ChIJN1t_tDeuEmsRUsoyG83frY4'
WHERE id = 'your-listing-uuid';
```

## API Response

The `store-details` function returns normalized JSON:

```json
{
  "name": "Goodwill Store",
  "address": "123 Main St, Springfield, IL 62701",
  "phone": "(555) 123-4567",
  "website": "https://goodwill.org",
  "rating": 4.3,
  "reviewCount": 142,
  "priceLevel": "PRICE_LEVEL_MODERATE",
  "openNow": true,
  "hours": [
    "Monday: 9:00 AM – 8:00 PM",
    "Tuesday: 9:00 AM – 8:00 PM",
    "..."
  ],
  "photos": [
    {
      "photoName": "places/ChIJ.../photos/...",
      "width": 800,
      "height": 600,
      "authorAttributions": [
        {
          "displayName": "Jane Smith",
          "uri": "https://www.google.com/maps/contrib/..."
        }
      ]
    }
  ],
  "reviews": [
    {
      "author": "John Doe",
      "authorUri": "https://www.google.com/maps/contrib/...",
      "rating": 5,
      "text": "Great selection and friendly staff!",
      "publishTime": "2024-11-01T12:34:56Z",
      "relativeTime": "2 weeks ago"
    }
  ],
  "attribution": "Powered by Google"
}
```

Photos are fetched via the `store-photo` proxy:
```
/store-photo?photo=places/ChIJ.../photos/...&listingId=uuid&maxWidth=800
```

The proxy validates the photo belongs to the listing's place_id (prevents open proxy abuse) and returns the image with `Cache-Control: public, max-age=86400, immutable`.

## UI Features

The thrift detail screen (`app/thrift/[id].tsx`) displays:

- ⭐ Rating and review count
- 🟢 Open/closed status badge
- 📅 Weekly hours
- 📞 Phone (tappable to call)
- 🌐 Website link
- 📸 Photo carousel (proxied server-side, no API key exposure) with author attribution overlays
- 💬 Recent reviews (up to 5) with author attribution and links
- 🏷️ "Powered by Google" attribution (required by Google's terms)
- 📝 Photo author names overlaid on each image with links to their Google profiles
- ⏳ Loading and error states

## Security & Abuse Protection

- **API key never exposed to client**: Photos proxied server-side, API key only in edge function secrets
- **Photo proxy validation**:
  - Strict regex: `^places/[A-Za-z0-9_-]+/photos/[A-Za-z0-9_-]+$` (prevents path traversal)
  - Validates `photoName` belongs to the listing's `place_id`
  - Rejects non-finite or out-of-range `maxWidth` values
- **Rate limiting**: Per-endpoint limits tracked in `edge_function_rate_limits` table
  - `store-details`: 30 requests/minute (~30 store views)
  - `store-photo`: 120 requests/minute (~24 stores @ 5 photos each)
  - Client IP from `cf-connecting-ip` header (Cloudflare's real client IP per [Deno Deploy docs](https://docs.deno.com/deploy/api/runtime-headers))
  - Fallbacks: `x-real-ip`, then leftmost `x-forwarded-for`
  - Shared helper at `supabase/functions/_shared/rate-limit.ts`
  - Old rate limit rows cleaned up automatically (> 5 minutes old)
- **Photo caching**: Client-side caching via `Cache-Control: public, max-age=86400, immutable` prevents refetches on re-renders
- **Photo limit**: 5 photos per listing (down from 10) to stay within rate limits
- **JWT verification disabled**: Set in `[functions.<name>]` section of `supabase/config.toml` per [Supabase CLI config reference](https://supabase.com/docs/guides/local-development/cli/config)
  - `store-photo`: `<Image>` tags can't send Authorization headers
  - `store-details`: Supports anonymous browsing of active listings
  - Security relies on validation + rate limiting + place_id verification
- **RLS on rate limits**: Service role only (no public access)
- **Input validation**: `listingId` validated against database before API calls
- **CORS configured** for Expo web builds

Deploy with `--no-verify-jwt`:
```bash
supabase functions deploy store-details --no-verify-jwt
supabase functions deploy store-photo --no-verify-jwt
```

## Cost Optimization

Since Google's terms prohibit persistent caching of Places content:

- **place_id lookup is one-time**: Once stored, no repeated Text Search calls
- **HTTP caching**: `Cache-Control: public, max-age=3600` (1 hour) on `store-details` response
  - Browsers and CDNs cache per the header
  - This is permitted client-side caching
- **Photo caching**: `Cache-Control: public, max-age=86400, immutable` (24 hours) on photos
  - Client-side caching prevents refetches on re-renders
- **Photo limit**: 5 photos per listing (balances user experience with API costs and rate limits)
- **Rate limiting**: Prevents abuse loops
  - `store-details`: 30 req/min (normal browsing ~1 store every 2 seconds)
  - `store-photo`: 120 req/min (24 stores @ 5 photos each)
- **Field masks**: Request only the fields displayed to minimize SKU costs

Places API (New) field-based pricing varies by SKU. Consult [Google's current pricing page](https://developers.google.com/maps/billing-and-pricing/pricing#places-new) for details.

## Limitations

1. **No persistent cache**: Each view after the HTTP cache expires calls the API (cost vs. compliance tradeoff)
2. **Rate limits**: 30 store-details/min, 120 photos/min per IP (normal browsing is fine; rapid scraping blocked)
3. **5 photos per listing**: Down from 10 to stay within rate limits and reduce costs
4. **place_id lookup accuracy**: Text Search matches within 200m; false negatives possible for dense areas
5. **Photo proxy bandwidth**: All photos proxied through edge function (consider Supabase bandwidth limits for high traffic)

## Future Enhancements

1. **Authenticated user rate limits**: Higher limits for logged-in users
2. **Place Search UI**: Add Google Places Autocomplete to create/edit forms for manual place_id selection
3. **Admin tools**: Dashboard to review auto-matched place_ids and fix mismatches
4. **Alternative providers**: Support Yelp or other APIs (each has its own terms/caching rules)
5. **Analytics**: Track which listings get the most detail views and API call costs
