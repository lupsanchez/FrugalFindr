import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '@/constants/AppConstants';
import { useAuth } from '@/lib/auth-context';
import { getLimitsForTier } from '@/lib/subscription';

export default function PostScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const tier = profile?.subscription_tier ?? 'free';
  const limits = getLimitsForTier(tier);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>What would you like to post?</Text>
      <Text style={styles.subtitle}>
        Your {tier} plan: {limits.yard_sales_per_month} yard sales/month,{' '}
        {limits.max_thrift_listings === -1 ? 'unlimited' : limits.max_thrift_listings} thrift listing
        {limits.max_thrift_listings === 1 ? '' : 's'}
      </Text>

      <Pressable style={styles.card} onPress={() => router.push('/yard-sale/new')}>
        <View style={[styles.iconWrap, { backgroundColor: COLORS.yardSale }]}>
          <Ionicons name="home" size={28} color="#fff" />
        </View>
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>Yard Sale</Text>
          <Text style={styles.cardDesc}>
            Post a yard sale with photos, tags, and times. Location stays hidden until your sale starts.
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
      </Pressable>

      <Pressable style={styles.card} onPress={() => router.push('/thrift/new')}>
        <View style={[styles.iconWrap, { backgroundColor: COLORS.thriftShop }]}>
          <Ionicons name="storefront" size={28} color="#fff" />
        </View>
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>Thrift Shop or Booth</Text>
          <Text style={styles.cardDesc}>
            List your thrift store or booth with hours, tags, and a permanent location pin.
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
      </Pressable>

      {tier === 'free' && (
        <Pressable style={styles.upgrade} onPress={() => router.push('/upgrade')}>
          <Text style={styles.upgradeText}>
            Upgrade to Premium for more posts and advance viewing
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: 8,
    marginBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  upgrade: {
    marginTop: 20,
    padding: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
  },
  upgradeText: {
    color: '#fff',
    textAlign: 'center',
    fontWeight: '600',
  },
});
