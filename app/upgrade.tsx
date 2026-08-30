import { ScrollView, StyleSheet, Text, View, Alert, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { COLORS } from '@/constants/AppConstants';
import { trackFunnel } from '@/lib/analytics';
import { useAuth } from '@/lib/auth-context';
import { purchasePremiumMobile, restorePurchases, startStripeCheckout } from '@/lib/payments';
import { PREMIUM_FEATURES } from '@/lib/subscription';

export default function UpgradeScreen() {
  const { profile, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const isPremium = profile?.subscription_tier === 'premium';

  const upgrade = async () => {
    trackFunnel('upgrade_tap', { platform: Platform.OS });
    setLoading(true);

    if (Platform.OS === 'web') {
      const result = await startStripeCheckout();
      if (result.error) Alert.alert('Checkout', result.error);
    } else {
      const result = await purchasePremiumMobile();
      if (result.error) {
        // Fallback messaging until RevenueCat keys + native module are installed
        Alert.alert(
          'Premium',
          `${result.error}\n\nYou can also subscribe on the web at frugalfindr.com.`
        );
      } else if (result.ok) {
        trackFunnel('upgrade_success', { provider: 'revenuecat' });
        await refreshProfile();
        Alert.alert('Welcome to Premium!', 'Your plan is now active.');
      }
    }

    setLoading(false);
  };

  const restore = async () => {
    setLoading(true);
    const result = await restorePurchases();
    setLoading(false);
    if (result.error) Alert.alert('Restore', result.error);
    else {
      await refreshProfile();
      Alert.alert('Restored', 'Purchases restored if an active subscription was found.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Ionicons name="star" size={48} color={COLORS.accent} />
        <Text style={styles.title}>FrugalFindr Premium</Text>
        <Text style={styles.subtitle}>
          Post more yard sales and see listings days in advance
        </Text>
        {isPremium && (
          <View style={styles.activeBadge}>
            <Text style={styles.activeText}>You&apos;re on Premium</Text>
          </View>
        )}
      </View>

      <View style={styles.features}>
        {PREMIUM_FEATURES.map((feature) => (
          <View key={feature} style={styles.featureRow}>
            <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
            <Text style={styles.featureText}>{feature}</Text>
          </View>
        ))}
      </View>

      <View style={styles.comparison}>
        <View style={styles.col}>
          <Text style={styles.colTitle}>Free</Text>
          <Text style={styles.colItem}>3 yard sales/mo</Text>
          <Text style={styles.colItem}>Today only</Text>
          <Text style={styles.colItem}>1 thrift listing</Text>
        </View>
        <View style={[styles.col, styles.colPremium]}>
          <Text style={[styles.colTitle, styles.colTitlePremium]}>Premium</Text>
          <Text style={[styles.colItem, styles.colItemPremium]}>$6.99/mo</Text>
          <Text style={[styles.colItem, styles.colItemPremium]}>20 yard sales/mo</Text>
          <Text style={[styles.colItem, styles.colItemPremium]}>7 days ahead</Text>
          <Text style={[styles.colItem, styles.colItemPremium]}>Unlimited thrift</Text>
        </View>
      </View>

      {!isPremium && (
        <Button
          title={Platform.OS === 'web' ? 'Subscribe with Stripe' : 'Upgrade to Premium'}
          onPress={upgrade}
          loading={loading}
        />
      )}

      {Platform.OS !== 'web' && (
        <Button
          title="Restore purchases"
          variant="outline"
          onPress={restore}
          disabled={loading}
          style={styles.restore}
        />
      )}

      <Text style={styles.note}>
        Web billing uses Stripe. iOS/Android use App Store / Play Billing via RevenueCat once
        configured. Both sync to your FrugalFindr profile tier.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24 },
  header: { alignItems: 'center', marginBottom: 32 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.text, marginTop: 12 },
  subtitle: { color: COLORS.textSecondary, textAlign: 'center', marginTop: 8 },
  activeBadge: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  activeText: { color: '#fff', fontWeight: '700' },
  features: { marginBottom: 24 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  featureText: { flex: 1, color: COLORS.text, fontSize: 15 },
  comparison: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  col: {
    flex: 1,
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  colPremium: { backgroundColor: COLORS.primary },
  colTitle: { fontWeight: '800', fontSize: 16, color: COLORS.text, marginBottom: 8 },
  colTitlePremium: { color: '#fff' },
  colItem: { color: COLORS.textSecondary, marginBottom: 4, fontSize: 13 },
  colItemPremium: { color: '#fff' },
  restore: { marginTop: 12 },
  note: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 16,
  },
});
