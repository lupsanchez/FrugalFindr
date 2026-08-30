import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';

import { supabase } from '@/lib/supabase';

type PurchasesModule = {
  default: {
    logIn: (id: string) => Promise<unknown>;
    getOfferings: () => Promise<{
      current?: { availablePackages: unknown[] };
    }>;
    purchasePackage: (pkg: unknown) => Promise<unknown>;
    restorePurchases: () => Promise<unknown>;
  };
};

async function loadPurchases(): Promise<PurchasesModule['default'] | null> {
  try {
    // Optional native dependency — installed for production mobile builds
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-purchases') as PurchasesModule;
    return mod.default ?? (mod as unknown as PurchasesModule['default']);
  } catch {
    return null;
  }
}

export async function startStripeCheckout(): Promise<{ url?: string; error?: string }> {
  const { data, error } = await supabase.functions.invoke('create-checkout', {
    body: {},
  });

  if (error) {
    return { error: error.message };
  }

  if (data?.url) {
    await Linking.openURL(data.url);
    return { url: data.url };
  }

  return { error: data?.error ?? 'Unable to start checkout' };
}

export function getRevenueCatApiKey(): string | null {
  const extra = Constants.expoConfig?.extra ?? {};
  if (Platform.OS === 'ios') {
    return (extra.revenueCatIosKey as string) || process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || null;
  }
  if (Platform.OS === 'android') {
    return (
      (extra.revenueCatAndroidKey as string) ||
      process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ||
      null
    );
  }
  return null;
}

export async function purchasePremiumMobile(): Promise<{ ok: boolean; error?: string }> {
  const apiKey = getRevenueCatApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error:
        'RevenueCat is not configured yet. Use web Stripe checkout, or add EXPO_PUBLIC_REVENUECAT_* keys and react-native-purchases.',
    };
  }

  const Purchases = await loadPurchases();
  if (!Purchases) {
    return {
      ok: false,
      error: 'Install react-native-purchases and rebuild the native app for IAP.',
    };
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await Purchases.logIn(user.id);
    }
    const offerings = await Purchases.getOfferings();
    const pkg = offerings.current?.availablePackages[0];
    if (!pkg) {
      return { ok: false, error: 'No Premium package configured in RevenueCat.' };
    }
    await Purchases.purchasePackage(pkg);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Purchase failed',
    };
  }
}

export async function restorePurchases(): Promise<{ ok: boolean; error?: string }> {
  const Purchases = await loadPurchases();
  if (!Purchases) {
    return { ok: false, error: 'Purchases module not available on this platform.' };
  }
  try {
    await Purchases.restorePurchases();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Restore failed',
    };
  }
}
