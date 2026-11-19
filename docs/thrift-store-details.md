# Thrift Store Details

This feature adds rich external store details (hours, photos, reviews, rating) to thrift listings via a Supabase Edge Function that fetches data from Google Places API.

## Architecture

- **Database**: `thrift_listings.place_id` links a listing to a Google Place
- **Edge Function**: `store-details` fetches Place Details from Google Places API
- **Cache**: `thrift_store_details_cache` table stores results for 24 hours to reduce API costs
- **UI**: `app/thrift/[id].tsx` displays the enriched details

## Setup

### 1. Database Migration

Apply the migration to add the `place_id` column and cache table:

```bash
supabase db push
```

This creates:
- `thrift_listings.place_id` column (nullable TEXT)
- `thrift_store_details_cache` table with RLS policies
- Indexes for performance

### 2. Configure Google Places API Key

The API key is stored as a Supabase function secret (never committed to the repo):

```bash
supabase secrets set GOOGLE_PLACES_API_KEY=your_actual_api_key_here
```

**Getting an API Key:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Enable the Places API (new) or Places API
3. Create an API key
4. Restrict it to Places API only for security

**Cost Considerations:**
- Place Details calls are charged per request (~$17/1000 requests for Basic Data)
- The 24-hour cache dramatically reduces costs for popular listings
- Consider setting up billing alerts in Google Cloud

### 3. Deploy the Edge Function

```bash
supabase functions deploy store-details
```

### 4. Link Thrift Listings to Google Places

When creating or editing a thrift listing, you'll need to populate the `place_id` field. This can be done:

**Option A: Manual SQL Update** (for existing listings)
```sql
UPDATE thrift_listings
SET place_id = 'ChIJN1t_tDeuEmsRUsoyG83frY4'
WHERE id = 'your-listing-uuid';
```

**Option B: Add Place Search to Create/Edit Flow** (future enhancement)
- Add Google Places Autocomplete to the listing form
- Store the selected place_id when creating/updating
- This requires adding the autocomplete component to `app/thrift/new.tsx` and `app/thrift/edit/[id].tsx`

## API Response

The edge function returns normalized JSON:

```json
{
  "name": "Goodwill Store",
  "address": "123 Main St, Springfield, IL 62701",
  "phone": "(555) 123-4567",
  "website": "https://goodwill.org",
  "rating": 4.3,
  "reviewCount": 142,
  "priceLevel": 1,
  "openNow": true,
  "hours": [
    "Monday: 9:00 AM – 8:00 PM",
    "Tuesday: 9:00 AM – 8:00 PM",
    "..."
  ],
  "photos": [
    {
      "url": "https://maps.googleapis.com/maps/api/place/photo?...",
      "width": 800,
      "height": 600
    }
  ],
  "reviews": [
    {
      "author": "John Doe",
      "rating": 5,
      "text": "Great selection and friendly staff!",
      "time": 1698765432,
      "relativeTime": "2 weeks ago"
    }
  ]
}
```

## UI Features

The thrift detail screen (`app/thrift/[id].tsx`) displays:

- ⭐ Rating and review count
- 🟢 Open/closed status badge
- 📅 Weekly hours
- 📞 Phone (tappable to call)
- 🌐 Website link
- 📸 Photo carousel from Google Places
- 💬 Recent reviews (up to 5)
- ⏳ Loading and error states

## Security

- API key is never exposed to the client (lives in Supabase secrets)
- Photo URLs contain the API key but are short-lived and proxied
- Cache table has RLS: public read for active listings, service role write only
- Input validation on `listingId` prevents injection
- CORS configured for Expo web builds

## Limitations

- Listings without a `place_id` show no external details (graceful degradation)
- Cache is 24 hours (stale data possible for rapidly changing hours)
- Google Places API has usage limits and costs
- Photos are hotlinked (consider downloading and storing in Supabase Storage for production)

## Future Enhancements

1. **Place Search UI**: Add Google Places Autocomplete to create/edit forms
2. **Cache Management**: Add admin UI to refresh or clear cache
3. **Photo Storage**: Download and store photos in Supabase Storage instead of hotlinking
4. **Alternative Providers**: Support Yelp, Foursquare, or other providers
5. **Analytics**: Track which listings get the most detail views
