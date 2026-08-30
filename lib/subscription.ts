import type { SubscriptionLimits, SubscriptionTier } from '@/lib/types/database';

export const SUBSCRIPTION_LIMITS: Record<SubscriptionTier, Omit<SubscriptionLimits, 'tier'>> = {
  free: {
    yard_sales_per_month: 3,
    advance_view_days: 0,
    max_thrift_listings: 1,
  },
  premium: {
    yard_sales_per_month: 20,
    advance_view_days: 7,
    max_thrift_listings: -1,
  },
};

export function getLimitsForTier(tier: SubscriptionTier) {
  return SUBSCRIPTION_LIMITS[tier];
}

export function canPostMoreYardSales(tier: SubscriptionTier, currentMonthCount: number): boolean {
  return currentMonthCount < SUBSCRIPTION_LIMITS[tier].yard_sales_per_month;
}

export function canPostMoreThrift(tier: SubscriptionTier, activeCount: number): boolean {
  const max = SUBSCRIPTION_LIMITS[tier].max_thrift_listings;
  return max === -1 || activeCount < max;
}

export function getAdvanceViewLabel(tier: SubscriptionTier): string {
  const days = SUBSCRIPTION_LIMITS[tier].advance_view_days;
  if (days === 0) return 'Today only';
  return `${days} days ahead`;
}

export const PREMIUM_FEATURES = [
  'Post up to 20 yard sales per month',
  'View yard sales up to 7 days in advance',
  'Unlimited thrift shop & booth listings',
  'Priority placement in search results',
];
