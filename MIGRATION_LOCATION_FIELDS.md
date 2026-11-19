# Yard Sale Location Fields Migration

This migration adds richer location details to yard sales while maintaining the existing time-gated privacy system.

## New Fields

The following optional fields have been added to the `yard_sales` table:

- **`neighborhood`** (TEXT, nullable): Neighborhood name (e.g., "Downtown", "Oak Park")
- **`intersection`** (TEXT, nullable): Cross street reference (e.g., "near Main & Oak")
- **`landmark`** (TEXT, nullable): Nearby landmark (e.g., "across from City Hall")
- **`location_hint`** (TEXT, nullable): Free-text location hint (e.g., "blue house on corner")
- **`share_full_address`** (BOOLEAN, default true): Controls whether full address is shared when sale opens

## Privacy Behavior

### Before Sale Opens:
- Location hints (neighborhood, intersection, landmark, location_hint) are **always visible**
- City and state are visible
- Exact address and coordinates are **hidden**

### After Sale Opens:
- If `share_full_address` is **true**: Full address and coordinates are revealed
- If `share_full_address` is **false**: Only city and hints remain visible (enhanced privacy)

## Applying the Migration

### Option 1: Using Supabase CLI (Recommended)
```bash
# Link your project if not already linked
supabase link --project-ref your-project-ref

# Apply the migration
supabase db push
```

### Option 2: Manual SQL Execution
Run the SQL file directly in the Supabase SQL Editor:
```
supabase/migrations/20261119000100_yard_sale_location_fields.sql
```

### Option 3: Using psql
```bash
psql "your-database-connection-string" -f supabase/migrations/20261119000100_yard_sale_location_fields.sql
```

## Updated Components

### Database:
- `yard_sales` table: Added 5 new columns
- `yard_sales_public` view: Updated to include new fields with privacy logic
- `nearby_yard_sales` RPC: Returns new fields
- `create_yard_sale` RPC: Accepts new optional parameters
- `update_yard_sale_location` RPC: Accepts new optional parameters

### TypeScript Types:
- `YardSale` interface: Added new fields
- `YardSalePublic` interface: Added new fields

### Mobile App (Expo):
- `app/yard-sale/new.tsx`: Optional input fields for location hints and privacy toggle
- `app/yard-sale/edit/[id].tsx`: Edit location hints and privacy settings
- `app/yard-sale/[id].tsx`: Display hints when location is hidden
- `components/YardSaleCard.tsx`: Show first hint in card preview

## Backward Compatibility

- All new fields are **nullable** and **optional**
- `share_full_address` defaults to **true** (existing behavior)
- Existing yard sales continue to work without changes
- No data migration needed

## Testing

### Manual Testing Steps:

1. **Create a new yard sale with hints:**
   - Open the app and navigate to "Post" tab
   - Fill in title, description, and address
   - Add optional hints: neighborhood, cross street, landmark, or location hint
   - Toggle "Share full address when sale starts" (default: ON)
   - Publish the sale

2. **Before sale time:**
   - View the sale in the list/map
   - Verify only city, state, and hints are visible
   - Verify no exact address or coordinates are shown

3. **After sale time (simulation):**
   - If `share_full_address` is true: Full address and "Get Directions" button appear
   - If `share_full_address` is false: Only city and hints remain

4. **Edit an existing sale:**
   - Edit a yard sale
   - Add/modify hints
   - Toggle privacy setting
   - Save and verify changes

### Database Testing:

```sql
-- Verify new columns exist
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'yard_sales'
  AND column_name IN ('neighborhood', 'intersection', 'landmark', 'location_hint', 'share_full_address');

-- Test privacy logic
SELECT id, title, city, neighborhood, address_line,
       location_visible, share_full_address
FROM yard_sales_public
LIMIT 5;

-- Test nearby_yard_sales RPC
SELECT id, title, city, neighborhood, intersection, landmark,
       location_hint, location_visible, share_full_address
FROM nearby_yard_sales(37.7749, -122.4194, 50000)
LIMIT 5;
```

## Migration Ordering

This migration is timestamped `20261119000100` to run after:
- `20260729000000_trust_payments_analytics.sql` (trust & safety, subscriptions, analytics)
- `20261119000000` (user-agreements branch)

The migration uses `IF NOT EXISTS` for column additions to support reruns.

## Technical Details

### Function Signature Changes
The migration properly handles function signature changes to avoid conflicts:
- **nearby_yard_sales**: Return type changed (added columns), requires `DROP FUNCTION` before recreate
- **create_yard_sale**: Added optional parameters, drops old signature to avoid overload
- **update_yard_sale_location**: Added optional parameters, drops old signature to avoid overload

### Clearing Hint Values
The `update_yard_sale_location` function uses a clear semantic:
- Pass **empty string** to clear/blank a hint field
- Pass **NULL** (omit the parameter) to leave the field unchanged
- The function stores `NULLIF(trim(value), '')` so empty strings become NULL in the database

### View and Grant Management
- **yard_sales_public view**: `DROP VIEW` loses grants, so `GRANT SELECT` is re-applied
- **nearby_yard_sales RPC**: `DROP FUNCTION` loses grants, so `GRANT EXECUTE` is re-applied to `authenticated, anon`

## Security Notes

- The migration maintains all existing RLS policies
- Location hints are intentionally public (privacy-friendly, no exact coordinates)
- Exact address/coordinates remain protected until sale opens
- The `share_full_address` flag provides additional privacy control
- Anonymous browsing still works: `nearby_yard_sales` and `yard_sales_public` remain accessible to `anon`
- Create/update functions restricted to `authenticated` only with explicit `REVOKE` from `PUBLIC` and `anon`
- All grants use full function signatures to avoid ambiguity
