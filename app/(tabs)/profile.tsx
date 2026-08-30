import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLORS } from '@/constants/AppConstants';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { getAdvanceViewLabel, getLimitsForTier } from '@/lib/subscription';
import type { ThriftListing, YardSale } from '@/lib/types/database';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile, signOut } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [analyticsOptIn, setAnalyticsOptIn] = useState(
    profile?.location_analytics_opt_in ?? false
  );
  const [mySales, setMySales] = useState<YardSale[]>([]);
  const [myThrift, setMyThrift] = useState<ThriftListing[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const tier = profile?.subscription_tier ?? 'free';
  const limits = getLimitsForTier(tier);

  const loadListings = useCallback(async () => {
    if (!user) return;

    const [salesRes, thriftRes] = await Promise.all([
      supabase.from('yard_sales').select('*').eq('host_id', user.id).order('start_at', { ascending: false }),
      supabase.from('thrift_listings').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
    ]);

    setMySales((salesRes.data ?? []) as YardSale[]);
    setMyThrift((thriftRes.data ?? []) as ThriftListing[]);
  }, [user]);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.display_name ?? '');
      setBio(profile.bio ?? '');
      setAnalyticsOptIn(profile.location_analytics_opt_in);
    }
  }, [profile]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);

    await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        bio: bio.trim() || null,
        location_analytics_opt_in: analyticsOptIn,
      })
      .eq('id', user.id);

    await refreshProfile();
    setSaving(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(displayName || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{displayName || 'Your Profile'}</Text>
        <View style={[styles.tierBadge, tier === 'premium' && styles.tierPremium]}>
          <Text style={styles.tierText}>{tier.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Edit Profile</Text>
        <Input value={displayName} onChangeText={setDisplayName} placeholder="Display name" />
        <Input value={bio} onChangeText={setBio} placeholder="Bio" multiline />
        <Button title="Save Profile" onPress={saveProfile} loading={saving} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Plan Limits</Text>
        <Text style={styles.limitText}>
          Yard sales: {limits.yard_sales_per_month}/month · View: {getAdvanceViewLabel(tier)}
        </Text>
        <Text style={styles.limitText}>
          Thrift listings: {limits.max_thrift_listings === -1 ? 'Unlimited' : limits.max_thrift_listings}
        </Text>
        {tier === 'free' && (
          <Button
            title="Upgrade to Premium"
            variant="secondary"
            onPress={() => router.push('/upgrade')}
            style={styles.upgradeBtn}
          />
        )}
      </View>

      <View style={styles.section}>
        <View style={styles.row}>
          <View style={styles.rowContent}>
            <Text style={styles.rowTitle}>Location Analytics</Text>
            <Text style={styles.rowDesc}>
              Share anonymous location data to see trending thrift areas
            </Text>
          </View>
          <Switch
            value={analyticsOptIn}
            onValueChange={setAnalyticsOptIn}
            trackColor={{ true: COLORS.primary }}
          />
        </View>
        {analyticsOptIn && (
          <Pressable style={styles.analyticsLink} onPress={() => router.push('/analytics')}>
            <Text style={styles.analyticsLinkText}>View Thrift Analytics →</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>My Yard Sales ({mySales.length})</Text>
        {mySales.map((sale) => (
          <Pressable
            key={sale.id}
            style={styles.listItem}
            onPress={() => router.push(`/yard-sale/edit/${sale.id}`)}
          >
            <Text style={styles.listTitle}>{sale.title}</Text>
            <Text style={styles.listMeta}>{sale.status} · {sale.city}</Text>
          </Pressable>
        ))}
        {mySales.length === 0 && (
          <Text style={styles.empty}>No yard sales yet</Text>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>My Thrift Listings ({myThrift.length})</Text>
        {myThrift.map((listing) => (
          <Pressable
            key={listing.id}
            style={styles.listItem}
            onPress={() => router.push(`/thrift/edit/${listing.id}`)}
          >
            <Text style={styles.listTitle}>{listing.name}</Text>
            <Text style={styles.listMeta}>{listing.listing_type} · {listing.status}</Text>
          </Pressable>
        ))}
        {myThrift.length === 0 && (
          <Text style={styles.empty}>No thrift listings yet</Text>
        )}
      </View>

      <Button title="Sign Out" variant="outline" onPress={signOut} style={styles.signOut} />

      <Button
        title="Delete account"
        variant="outline"
        loading={deleting}
        style={styles.deleteAccount}
        onPress={() => {
          Alert.alert(
            'Delete account?',
            'This permanently deletes your profile, listings, and login. This cannot be undone.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                  setDeleting(true);
                  const { error } = await supabase.functions.invoke('delete-account');
                  setDeleting(false);
                  if (error) {
                    Alert.alert('Error', error.message);
                    return;
                  }
                  await signOut();
                },
              },
            ]
          );
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
  },
  name: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 12,
    color: COLORS.text,
  },
  tierBadge: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: COLORS.border,
  },
  tierPremium: {
    backgroundColor: COLORS.accent,
  },
  tierText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.text,
  },
  section: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  limitText: {
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  upgradeBtn: {
    marginTop: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowContent: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
    color: COLORS.text,
  },
  rowDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  analyticsLink: {
    marginTop: 12,
  },
  analyticsLinkText: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  listItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  listTitle: {
    fontWeight: '600',
    color: COLORS.text,
  },
  listMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  empty: {
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  signOut: {
    marginTop: 8,
  },
  deleteAccount: {
    marginTop: 12,
    borderColor: '#DC2626',
  },
});
