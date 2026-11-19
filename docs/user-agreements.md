# User Agreement Feature

## Overview

The user agreement feature ensures all users accept the Terms of Service and Privacy Policy before using FrugalFindr. Agreements are tracked in the database with version control and timestamps.

## Database Schema

The `user_agreements` table tracks acceptance/decline events:

- `id` - Unique agreement record ID
- `user_id` - Foreign key to auth.users
- `terms_version` - Version identifier (e.g., "2026-07-29")
- `accepted` - Boolean: true for accept, false for decline
- `accepted_at` - Timestamp when accepted (null if declined)
- `declined_at` - Timestamp when declined (null if accepted)
- `created_at` - Record creation timestamp

Records are **append-only** (no UPDATE or DELETE) to maintain an audit trail.

## RLS Policies

Row-Level Security ensures:
- Users can only read their own agreement records
- Users can only insert their own agreement records
- No UPDATE or DELETE operations are allowed (audit log integrity)

## Migration

Apply the migration to your Supabase project:

### Option 1: Supabase CLI (Recommended)

```bash
# If you have local Supabase setup
supabase db push

# Or apply a specific migration
supabase migration up
```

### Option 2: Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Open `supabase/migrations/20261119000000_user_agreements.sql`
4. Copy the entire contents
5. Paste into the SQL Editor
6. Click **Run**

## Functions

### `has_accepted_terms(terms_version)`

Checks if the **authenticated caller** has accepted a specific terms version. Uses `auth.uid()` internally for security - users can only check their own status.

```typescript
const { data } = await supabase.rpc('has_accepted_terms', {
  p_terms_version: '2026-07-29'
});
// Returns boolean (false if not authenticated)
```

**Security:** `SECURITY INVOKER` with RLS enforced. Only authenticated users can call this function.

### `record_user_agreement(terms_version, accepted)`

Records the **authenticated caller's** acceptance or decline of terms. Users can only record their own agreements.

```typescript
await supabase.rpc('record_user_agreement', {
  p_terms_version: '2026-07-29',
  p_accepted: true
});
```

**Security:** `SECURITY DEFINER` but validates `auth.uid()` and only inserts for the caller. Only authenticated users can execute this function.

## App Integration

The modal appears automatically when:
1. A user completes onboarding (has display_name)
2. The user has not accepted the current terms version
3. The user is trying to access the main app

Users who decline are signed out and must accept to use the app.

## Updating Terms Version

When updating terms:

1. Update the `TERMS_VERSION` constant in:
   - `components/ui/UserAgreementModal.tsx`
   - `lib/auth-context.tsx`

2. Update the "Last updated" date in:
   - `apps/marketing/src/app/terms/page.tsx`
   - `apps/marketing/src/app/privacy/page.tsx`

3. All users will be prompted to accept the new version on next launch.

## Testing

To test the flow:

1. Create a new user account
2. Complete onboarding
3. The user agreement modal should appear
4. Test both Accept and Decline flows

To reset for testing:

```sql
-- View your agreements
SELECT * FROM user_agreements WHERE user_id = auth.uid();

-- Delete to test again (admin only)
DELETE FROM user_agreements WHERE user_id = '<user-id>';
```
