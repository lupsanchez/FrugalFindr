import { format } from 'date-fns';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS } from '@/constants/AppConstants';
import { formatDistance } from '@/lib/geo';
import { getStoragePublicUrl } from '@/lib/supabase';
import type { YardSalePublic } from '@/lib/types/database';

interface YardSaleCardProps {
  sale: YardSalePublic;
}

function getLocationHint(sale: YardSalePublic): string {
  const hints: string[] = [];
  
  if (sale.neighborhood) hints.push(sale.neighborhood);
  if (sale.intersection) hints.push(sale.intersection);
  if (sale.landmark) hints.push(sale.landmark);
  if (sale.location_hint) hints.push(sale.location_hint);
  
  const hintText = hints.length > 0 ? hints[0] : 'Location hidden until sale starts';
  return `${sale.city}, ${sale.state} · ${hintText}`;
}

export function YardSaleCard({ sale }: YardSaleCardProps) {
  const imageUrl = sale.image_paths[0]
    ? getStoragePublicUrl('yard-sale-images', sale.image_paths[0])
    : null;

  return (
    <Link href={`/yard-sale/${sale.id}`} asChild>
      <Pressable style={styles.card}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.image} contentFit="cover" />
        ) : (
          <View style={[styles.image, styles.placeholder]}>
            <Text style={styles.placeholderText}>Yard Sale</Text>
          </View>
        )}
        <View style={styles.content}>
          <Text style={styles.title} numberOfLines={1}>{sale.title}</Text>
          <Text style={styles.meta}>
            {format(new Date(sale.start_at), 'h:mm a')} – {format(new Date(sale.end_at), 'h:mm a')}
          </Text>
          <Text style={styles.location}>
            {sale.location_visible ? (
              sale.share_full_address && sale.address_line
                ? `${sale.city}, ${sale.state}`
                : `${sale.city}, ${sale.state} (city only)`
            ) : (
              getLocationHint(sale)
            )}
          </Text>
          <View style={styles.footer}>
            <Text style={styles.distance}>{formatDistance(sale.distance_m)}</Text>
            {sale.location_visible && (
              <View style={styles.liveBadge}>
                <Text style={styles.liveText}>Live now</Text>
              </View>
            )}
          </View>
          {sale.tags.length > 0 && (
            <Text style={styles.tags} numberOfLines={1}>{sale.tags.join(' · ')}</Text>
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
    backgroundColor: COLORS.yardSale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  content: {
    flex: 1,
    padding: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  meta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  location: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  distance: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
  },
  liveBadge: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  liveText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  tags: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});
