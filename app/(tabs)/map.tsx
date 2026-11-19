import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DiscoveryMap } from '@/components/DiscoveryMap';
import { LoadingScreen } from '@/components/LoadingScreen';
import { TagSelector } from '@/components/TagSelector';
import { COLORS } from '@/constants/AppConstants';
import { thriftListingsToMapPins, yardSalesToMapPins } from '@/lib/geo';
import { useLocation } from '@/lib/hooks/useLocation';
import { useNearbyThrift } from '@/lib/hooks/useNearbyThrift';
import { useNearbyYardSales } from '@/lib/hooks/useNearbyYardSales';
import type { MapPin } from '@/lib/types/database';

export default function MapScreen() {
  const router = useRouter();
  const { location, loading: locLoading, error: locError } = useLocation();
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [showThrift, setShowThrift] = useState(true);
  const [showSales, setShowSales] = useState(true);

  const lat = location?.latitude ?? null;
  const lng = location?.longitude ?? null;

  const { sales, loading: salesLoading } = useNearbyYardSales(lat, lng, new Date(), tagFilter);
  const { listings, loading: thriftLoading } = useNearbyThrift(lat, lng, tagFilter);

  const pins = useMemo(() => {
    const result: MapPin[] = [];
    if (showSales) result.push(...yardSalesToMapPins(sales));
    if (showThrift) result.push(...thriftListingsToMapPins(listings));
    return result;
  }, [sales, listings, showSales, showThrift]);

  const handlePinPress = (pin: MapPin) => {
    if (pin.type === 'yard_sale') {
      router.push(`/yard-sale/${pin.id}`);
    } else {
      router.push(`/thrift/${pin.id}`);
    }
  };

  if (locLoading) {
    return <LoadingScreen message="Getting your location..." />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <View style={styles.toggleRow}>
          <Pressable
            style={[styles.toggle, showSales && styles.toggleActive]}
            onPress={() => setShowSales(!showSales)}
          >
            <Text style={[styles.toggleText, showSales && styles.toggleTextActive]}>
              Yard Sales
            </Text>
          </Pressable>
          <Pressable
            style={[styles.toggle, showThrift && styles.toggleActiveThrift]}
            onPress={() => setShowThrift(!showThrift)}
          >
            <Text style={[styles.toggleText, showThrift && styles.toggleTextActive]}>
              Thrift
            </Text>
          </Pressable>
        </View>
        <TagSelector selected={tagFilter} onChange={setTagFilter} />
      </View>

      {locError && (
        <Text style={styles.error}>{locError} — showing default map area.</Text>
      )}

      {(salesLoading || thriftLoading) && pins.length === 0 ? (
        <LoadingScreen message="Finding nearby listings..." />
      ) : (
        <DiscoveryMap
          pins={pins}
          userLat={lat}
          userLng={lng}
          onPinPress={handlePinPress}
        />
      )}

      <View style={styles.legend}>
        <Text style={styles.legendText}>
          {sales.length} yard sales · {listings.length} thrift spots
        </Text>
      </View>

      <Pressable
        style={styles.routesButton}
        onPress={() => router.push('/routes')}
      >
        <Ionicons name="navigate" size={20} color="#fff" />
        <Text style={styles.routesButtonText}>Routes</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  filters: {
    padding: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  toggle: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleActive: {
    backgroundColor: COLORS.yardSale,
    borderColor: COLORS.yardSale,
  },
  toggleActiveThrift: {
    backgroundColor: COLORS.thriftShop,
    borderColor: COLORS.thriftShop,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  toggleTextActive: {
    color: '#fff',
  },
  error: {
    padding: 8,
    color: COLORS.warning,
    fontSize: 12,
    textAlign: 'center',
  },
  legend: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  legendText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  routesButton: {
    position: 'absolute',
    bottom: 60,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    gap: 8,
  },
  routesButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});
