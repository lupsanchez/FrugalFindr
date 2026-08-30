-- Launch-city seed template for FrugalFindr soft launch.
-- Replace coordinates/city with your launch metro before running.
-- Creates demo thrift listings only (no auth users). Prefer real host accounts in production.

-- Example: Phoenix, AZ downtown area
-- Run via Supabase SQL editor after creating real host profiles, OR use the app to post.

-- Helper note: nearby_* RPCs need published yard sales / active thrift listings.
-- Recommended soft-launch process:
-- 1. Create 10–20 host accounts in the launch city
-- 2. Give them a free Premium trial:
--      SELECT public.set_subscription_tier('<user_uuid>', 'premium', 'manual', null, null, 'active', now() + interval '60 days');
--    (call via service role / SQL editor)
-- 3. Have hosts post real yard sales and thrift shops for the coming weekend
-- 4. Verify map/list in the launch city before ads

-- Sample thrift shop (requires an existing profile UUID):
-- SELECT public.create_thrift_listing(
--   'shop',
--   'Desert Finds Thrift',
--   'Community thrift shop — sample listing for launch seed.',
--   33.4484, -112.0740,
--   '123 Main St',
--   'Phoenix',
--   'AZ',
--   '85004',
--   ARRAY['Clothing','Vintage','Home Decor'],
--   ARRAY[]::text[],
--   '{"general":"Mon-Sat 10am-6pm"}'::jsonb,
--   null,
--   null
-- );

SELECT 'Use real host accounts for launch seed — see comments in this file.' AS instruction;
