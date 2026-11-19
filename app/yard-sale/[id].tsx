import { format } from 'date-fns';
import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';

import { LoadingScreen } from '@/components/LoadingScreen';
import { ReportListingButton } from '@/components/ReportListingButton';
import { Button } from '@/components/ui/Button';
import { COLORS } from '@/constants/AppConstants';
import { recordAnalyticsEvent } from '@/lib/api';
import { trackFunnel } from '@/lib/analytics';
import { formatDistance } from '@/lib/geo';
import { useAuth } from '@/lib/auth-context';
import { supabase, getStoragePublicUrl } from '@/lib/supabase';
import type { YardSalePublic } from '@/lib/types/database';

export default function YardSaleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [sale, setSale] = useState<YardSalePublic | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data } = await supabase.rpc('nearby_yard_sales', {
        user_lat: 39.8283,
        user_lng: -98.5795,
        radius_m: 99999999,
        filter_date: format(new Date(), 'yyyy-MM-dd'),
      });

      const found = ((data ?? []) as YardSalePublic[]).find((s) => s.id === id);
      setSale(found ?? null);
      setLoading(false);

      if (found) {
        recordAnalyticsEvent('sale_view', { metadata: { sale_id: id } });
        trackFunnel('sale_view', { listing_type: 'yard_sale', listing_id: id });
      }
    }
    load();
  }, [id]);

  if (loading) return <LoadingScreen />;
  if (!sale) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFound}>Yard sale not found or no longer available.</Text>
      </View>
    );
  }

  const isOwner = user?.id === sale.host_id;

  const openDirections = () => {
    if (sale.display_lat && sale.display_lng) {
      recordAnalyticsEvent('directions_tap', {
        lat: sale.display_lat,
        lng: sale.display_lng,
        metadata: { sale_id: id },
      });
      Linking.openURL(
        `https://maps.google.com/?q=${sale.display_lat},${sale.display_lng}`
      );
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {sale.image_paths.map((path) => (
        <Image
          key={path}
          source={{ uri: getStoragePublicUrl('yard-sale-images', path) }}
          style={styles.hero}
          contentFit="cover"
        />
      ))}

      <Text style={styles.title}>{sale.title}</Text>
      <Text style={styles.time}>
        {format(new Date(sale.start_at), 'EEEE, MMM d · h:mm a')} –{' '}
        {format(new Date(sale.end_at), 'h:mm a')}
      </Text>

      {sale.location_visible ? (
        <View style={styles.locationBox}>
          <Text style={styles.locationLabel}>Location (live now)</Text>
          {sale.share_full_address && sale.address_line ? (
            <>
              <Text style={styles.address}>{sale.address_line}</Text>
              <Text style={styles.city}>{sale.city}, {sale.state}</Text>
              <Button title="Get Directions" onPress={openDirections} style={styles.directions} />
            </>
          ) : (
            <>
              <Text style={styles.city}>{sale.city}, {sale.state}</Text>
              <Text style={styles.privacyNote}>
                Host chose to share city only (no street address)
              </Text>
            </>
          )}
        </View>
      ) : (
        <View style={styles.hiddenBox}>
          <Text style={styles.hiddenTitle}>Location hidden until sale starts</Text>
          <Text style={styles.hiddenText}>
            General area: {sale.city}, {sale.state}
          </Text>
          {(sale.neighborhood || sale.intersection || sale.landmark || sale.location_hint) && (
            <View style={styles.hintsBox}>
              <Text style={styles.hintsTitle}>Location hints:</Text>
              {sale.neighborhood && (
                <Text style={styles.hintItem}>📍 {sale.neighborhood}</Text>
              )}
              {sale.intersection && (
                <Text style={styles.hintItem}>🛣️ {sale.intersection}</Text>
              )}
              {sale.landmark && (
                <Text style={styles.hintItem}>🏛️ {sale.landmark}</Text>
              )}
              {sale.location_hint && (
                <Text style={styles.hintItem}>💡 {sale.location_hint}</Text>
              )}
            </View>
          )}
          <Text style={styles.hiddenText}>
            {sale.share_full_address
              ? `Full address appears at ${format(new Date(sale.start_at), 'h:mm a')} on sale day.`
              : 'Host will share city only when sale starts (no street address).'}
          </Text>
        </View>
      )}

      {sale.description && (
        <Text style={styles.description}>{sale.description}</Text>
      )}

      {sale.tags.length > 0 && (
        <View style={styles.tags}>
          {sale.tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.distance}>{formatDistance(sale.distance_m)} away</Text>

      {isOwner ? (
        <Button
          title="Edit Listing"
          variant="outline"
          onPress={() => router.push(`/yard-sale/edit/${sale.id}`)}
          style={styles.editBtn}
        />
      ) : (
        <View style={styles.editBtn}>
          <ReportListingButton listingType="yard_sale" listingId={sale.id} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  notFound: { color: COLORS.textSecondary, textAlign: 'center' },
  hero: { width: '100%', height: 200, borderRadius: 14, marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  time: { color: COLORS.textSecondary, marginTop: 4, marginBottom: 16 },
  locationBox: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    marginBottom: 16,
  },
  locationLabel: { fontWeight: '700', color: COLORS.primary, marginBottom: 4 },
  address: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  city: { color: COLORS.textSecondary, marginTop: 2 },
  privacyNote: { color: COLORS.textSecondary, marginTop: 8, fontSize: 13, fontStyle: 'italic' },
  directions: { marginTop: 12 },
  hiddenBox: {
    backgroundColor: COLORS.warning + '22',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  hiddenTitle: { fontWeight: '700', color: COLORS.warning },
  hiddenText: { color: COLORS.textSecondary, marginTop: 4, fontSize: 13 },
  hintsBox: {
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  hintsTitle: {
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
    fontSize: 13,
  },
  hintItem: {
    color: COLORS.text,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  description: { color: COLORS.text, lineHeight: 22, marginBottom: 16 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tag: {
    backgroundColor: COLORS.primary + '22',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  distance: { color: COLORS.textSecondary, fontWeight: '600' },
  editBtn: { marginTop: 20 },
});
