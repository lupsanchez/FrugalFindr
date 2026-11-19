import * as Linking from 'expo-linking';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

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
import type { StoreDetails, ThriftListingPublic } from '@/lib/types/database';
import Constants from 'expo-constants';

const supabaseUrl =
  Constants.expoConfig?.extra?.supabaseUrl ??
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  '';

export default function ThriftDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { location } = useLocation();
  const [listing, setListing] = useState<ThriftListingPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [storeDetails, setStoreDetails] = useState<StoreDetails | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);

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
        
        fetchStoreDetails(id);
      }
    }
    load();
  }, [id, location]);

  async function fetchStoreDetails(listingId: string) {
    setDetailsLoading(true);
    setDetailsError(null);
    try {
      const { data, error } = await supabase.functions.invoke('store-details', {
        body: { listingId },
      });

      if (error) {
        throw error;
      }

      setStoreDetails(data);
    } catch (err) {
      console.error('Failed to fetch store details:', err);
      setDetailsError(
        err instanceof Error ? err.message : 'Failed to load store details'
      );
    } finally {
      setDetailsLoading(false);
    }
  }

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

      {storeDetails?.photos && storeDetails.photos.length > 0 && (
        <View style={styles.photosSection}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoScroll}>
            {storeDetails.photos.map((photo, idx) => (
              <View key={idx} style={styles.photoContainer}>
                <Image
                  source={{
                    uri: `${supabaseUrl}/functions/v1/store-photo?photo=${encodeURIComponent(photo.photoName)}&listingId=${id}&maxWidth=800`,
                  }}
                  style={styles.storePhoto}
                  contentFit="cover"
                />
                {photo.authorAttributions && photo.authorAttributions.length > 0 && (
                  <View style={styles.photoAttribution}>
                    {photo.authorAttributions[0].uri ? (
                      <Text
                        style={[styles.photoAttributionText, styles.photoAttributionLink]}
                        onPress={() => Linking.openURL(photo.authorAttributions![0].uri!)}
                        numberOfLines={1}
                      >
                        © {photo.authorAttributions[0].displayName}
                      </Text>
                    ) : (
                      <Text style={styles.photoAttributionText} numberOfLines={1}>
                        © {photo.authorAttributions[0].displayName}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.badge}>
        <Text style={styles.badgeText}>{typeLabel}</Text>
      </View>
      <Text style={styles.title}>{listing.name}</Text>
      
      {storeDetails?.rating && (
        <View style={styles.ratingRow}>
          <Text style={styles.ratingText}>⭐ {storeDetails.rating.toFixed(1)}</Text>
          {storeDetails.reviewCount && (
            <Text style={styles.reviewCount}>({storeDetails.reviewCount} reviews)</Text>
          )}
          {storeDetails.openNow !== undefined && (
            <View style={[styles.openBadge, storeDetails.openNow && styles.openBadgeOpen]}>
              <Text style={styles.openText}>{storeDetails.openNow ? 'Open now' : 'Closed'}</Text>
            </View>
          )}
        </View>
      )}

      <Text style={styles.address}>{listing.address_line}</Text>
      <Text style={styles.city}>{listing.city}, {listing.state}</Text>
      <Text style={styles.distance}>{formatDistance(listing.distance_m)} away</Text>

      {listing.description && (
        <Text style={styles.description}>{listing.description}</Text>
      )}

      {detailsLoading && (
        <View style={styles.detailsLoading}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.detailsLoadingText}>Loading store details...</Text>
        </View>
      )}

      {detailsError && (
        <Text style={styles.detailsError}>Store details unavailable</Text>
      )}

      {storeDetails?.hours && storeDetails.hours.length > 0 && (
        <View style={styles.hoursSection}>
          <Text style={styles.sectionTitle}>Hours</Text>
          {storeDetails.hours.map((dayHours, idx) => (
            <Text key={idx} style={styles.hoursText}>{dayHours}</Text>
          ))}
        </View>
      )}

      {storeDetails?.phone && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Phone:</Text>
          <Text style={styles.infoValue} onPress={() => Linking.openURL(`tel:${storeDetails.phone}`)}>
            {storeDetails.phone}
          </Text>
        </View>
      )}

      {storeDetails?.website && (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Website:</Text>
          <Text style={styles.infoValue} onPress={() => Linking.openURL(storeDetails.website!)}>
            {storeDetails.website}
          </Text>
        </View>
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

      {storeDetails?.reviews && storeDetails.reviews.length > 0 && (
        <View style={styles.reviewsSection}>
          <Text style={styles.sectionTitle}>Recent Reviews</Text>
          {storeDetails.reviews.map((review, idx) => (
            <View key={idx} style={styles.review}>
              <View style={styles.reviewHeader}>
                {review.authorUri ? (
                  <Text
                    style={[styles.reviewAuthor, styles.reviewAuthorLink]}
                    onPress={() => Linking.openURL(review.authorUri!)}
                  >
                    {review.author}
                  </Text>
                ) : (
                  <Text style={styles.reviewAuthor}>{review.author}</Text>
                )}
                <Text style={styles.reviewRating}>⭐ {review.rating}</Text>
              </View>
              <Text style={styles.reviewText} numberOfLines={3}>{review.text}</Text>
              {review.relativeTime && (
                <Text style={styles.reviewTime}>{review.relativeTime}</Text>
              )}
            </View>
          ))}
          {storeDetails.attribution && (
            <Text style={styles.attribution}>{storeDetails.attribution}</Text>
          )}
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

      {(listing.website || storeDetails?.website) && (
        <Button
          title="Visit Website"
          variant="outline"
          onPress={() => Linking.openURL(storeDetails?.website || listing.website!)}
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
  photosSection: { marginBottom: 16 },
  photoScroll: { marginBottom: 0 },
  photoContainer: { marginRight: 8 },
  storePhoto: { width: 200, height: 150, borderRadius: 10 },
  photoAttribution: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    right: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  photoAttributionText: { color: '#fff', fontSize: 9 },
  photoAttributionLink: { textDecorationLine: 'underline' },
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
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 6,
  },
  ratingText: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  reviewCount: { fontSize: 14, color: COLORS.textSecondary },
  openBadge: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 4,
  },
  openBadgeOpen: { backgroundColor: '#10B981' },
  openText: { color: '#fff', fontWeight: '600', fontSize: 11 },
  address: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginTop: 8 },
  city: { color: COLORS.textSecondary },
  distance: { color: COLORS.primary, fontWeight: '600', marginTop: 4, marginBottom: 16 },
  description: { color: COLORS.text, lineHeight: 22, marginBottom: 12 },
  detailsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
  },
  detailsLoadingText: { color: COLORS.textSecondary, fontSize: 14 },
  detailsError: { color: COLORS.textSecondary, fontSize: 13, marginBottom: 8, fontStyle: 'italic' },
  hoursSection: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border || '#E5E7EB',
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  hoursText: { color: COLORS.textSecondary, fontSize: 14, marginBottom: 4 },
  infoRow: { flexDirection: 'row', marginBottom: 8 },
  infoLabel: { color: COLORS.textSecondary, fontWeight: '600', marginRight: 6 },
  infoValue: { color: COLORS.primary, flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16, marginTop: 12 },
  tag: {
    backgroundColor: COLORS.primary + '22',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  reviewsSection: { marginBottom: 16 },
  review: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border || '#E5E7EB',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  reviewAuthor: { fontWeight: '600', color: COLORS.text },
  reviewAuthorLink: { color: COLORS.primary, textDecorationLine: 'underline' },
  reviewRating: { color: COLORS.text, fontSize: 14 },
  reviewText: { color: COLORS.text, lineHeight: 20, marginBottom: 4 },
  reviewTime: { color: COLORS.textSecondary, fontSize: 12 },
  attribution: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 8,
    fontStyle: 'italic',
  },
  directions: { marginTop: 8 },
  websiteBtn: { marginTop: 12 },
  editBtn: { marginTop: 12 },
});
