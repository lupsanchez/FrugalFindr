import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { LoadingScreen } from '@/components/LoadingScreen';
import { ReportListingButton } from '@/components/ReportListingButton';
import { Button } from '@/components/ui/Button';
import { COLORS } from '@/constants/AppConstants';
import { recordAnalyticsEvent } from '@/lib/api';
import { trackFunnel } from '@/lib/analytics';
import { formatDistance } from '@/lib/geo';
import { useAuth } from '@/lib/auth-context';
import { useLocation } from '@/lib/hooks/useLocation';
import { supabase, getStoragePublicUrl } from '@/lib/supabase';
import type { ThriftListingPublic } from '@/lib/types/database';

export default function ThriftDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { location } = useLocation();
  const [listing, setListing] = useState<ThriftListingPublic | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const lat = location?.latitude ?? 39.8283;
      const lng = location?.longitude ?? -98.5795;

      const { data } = await supabase.rpc('nearby_thrift_listings', {
        user_lat: lat,
        user_lng: lng,
        radius_m: 99999999,
      });

      const found = ((data ?? []) as ThriftListingPublic[]).find((l) => l.id === id);
      setListing(found ?? null);
      setLoading(false);

      if (found) {
        recordAnalyticsEvent('sale_view', { metadata: { thrift_id: id } });
        trackFunnel('sale_view', { listing_type: 'thrift', listing_id: id });
      }
    }
    load();
  }, [id, location]);

  if (loading) return <LoadingScreen />;
  if (!listing) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFound}>Thrift listing not found.</Text>
      </View>
    );
  }

  const isOwner = user?.id === listing.owner_id;
  const typeLabel = listing.listing_type === 'shop' ? 'Thrift Shop' : 'Thrift Booth';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {listing.image_paths.map((path) => (
        <Image
          key={path}
          source={{ uri: getStoragePublicUrl('thrift-images', path) }}
          style={styles.hero}
          contentFit="cover"
        />
      ))}

      <View style={styles.badge}>
        <Text style={styles.badgeText}>{typeLabel}</Text>
      </View>
      <Text style={styles.title}>{listing.name}</Text>
      <Text style={styles.address}>{listing.address_line}</Text>
      <Text style={styles.city}>{listing.city}, {listing.state}</Text>
      <Text style={styles.distance}>{formatDistance(listing.distance_m)} away</Text>

      {listing.description && (
        <Text style={styles.description}>{listing.description}</Text>
      )}

      {listing.hours_json?.general && (
        <Text style={styles.hours}>Hours: {listing.hours_json.general}</Text>
      )}

      {listing.tags.length > 0 && (
        <View style={styles.tags}>
          {listing.tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      )}

      <Button
        title="Get Directions"
        onPress={() => {
          recordAnalyticsEvent('directions_tap', {
            lat: listing.lat,
            lng: listing.lng,
            metadata: { thrift_id: id },
          });
          Linking.openURL(`https://maps.google.com/?q=${listing.lat},${listing.lng}`);
        }}
        style={styles.directions}
      />

      {listing.website && (
        <Button
          title="Visit Website"
          variant="outline"
          onPress={() => Linking.openURL(listing.website!)}
          style={styles.websiteBtn}
        />
      )}

      {isOwner ? (
        <Button
          title="Edit Listing"
          variant="outline"
          onPress={() => router.push(`/thrift/edit/${listing.id}`)}
          style={styles.editBtn}
        />
      ) : (
        <View style={styles.editBtn}>
          <ReportListingButton listingType="thrift" listingId={listing.id} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound: { color: COLORS.textSecondary },
  hero: { width: '100%', height: 200, borderRadius: 14, marginBottom: 16 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.thriftShop,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 8,
  },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  address: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginTop: 8 },
  city: { color: COLORS.textSecondary },
  distance: { color: COLORS.primary, fontWeight: '600', marginTop: 4, marginBottom: 16 },
  description: { color: COLORS.text, lineHeight: 22, marginBottom: 12 },
  hours: { color: COLORS.textSecondary, marginBottom: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tag: {
    backgroundColor: COLORS.primary + '22',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  directions: { marginTop: 8 },
  websiteBtn: { marginTop: 12 },
  editBtn: { marginTop: 12 },
});
