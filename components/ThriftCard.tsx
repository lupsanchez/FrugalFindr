import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/AppConstants';
import { formatDistance } from '@/lib/geo';
import { getStoragePublicUrl } from '@/lib/supabase';
import type { ThriftListingPublic } from '@/lib/types/database';

interface ThriftCardProps {
  listing: ThriftListingPublic;
}

export function ThriftCard({ listing }: ThriftCardProps) {
  const imageUrl = listing.image_paths[0]
    ? getStoragePublicUrl('thrift-images', listing.image_paths[0])
    : null;

  const typeLabel = listing.listing_type === 'shop' ? 'Thrift Shop' : 'Thrift Booth';
  const typeColor = listing.listing_type === 'shop' ? COLORS.thriftShop : COLORS.thriftBooth;

  return (
    <Link href={`/thrift/${listing.id}`} asChild>
      <Pressable style={styles.card}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} contentFit="cover" />
        ) : (
          <View style={[styles.image, styles.placeholder, { backgroundColor: typeColor }]}>
            <Text style={styles.placeholderText}>{typeLabel}</Text>
          </View>
        )}
        <View style={styles.content}>
          <View style={[styles.badge, { backgroundColor: typeColor }]}>
            <Text style={styles.badgeText}>{typeLabel}</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>{listing.name}</Text>
          <Text style={styles.location}>{listing.city}, {listing.state}</Text>
          <Text style={styles.distance}>{formatDistance(listing.distance_m)}</Text>
          {listing.tags.length > 0 && (
            <Text style={styles.tags} numberOfLines={1}>{listing.tags.join(' · ')}</Text>
          )}
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
  },
  image: {
    width: 100,
    height: 100,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  content: {
    flex: 1,
    padding: 12,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginBottom: 4,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  location: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  distance: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 4,
  },
  tags: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});
