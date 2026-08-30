import { StyleSheet, Text, View } from 'react-native';
import MapboxGL from '@rnmapbox/maps';

import { COLORS, MAPBOX_ACCESS_TOKEN } from '@/constants/AppConstants';
import type { MapPin } from '@/lib/types/database';

if (MAPBOX_ACCESS_TOKEN) {
  MapboxGL.setAccessToken(MAPBOX_ACCESS_TOKEN);
}

interface DiscoveryMapProps {
  pins: MapPin[];
  userLat?: number | null;
  userLng?: number | null;
  onPinPress?: (pin: MapPin) => void;
}

function pinColor(pin: MapPin): string {
  if (pin.type === 'yard_sale') return COLORS.yardSale;
  return pin.listingType === 'booth' ? COLORS.thriftBooth : COLORS.thriftShop;
}

export function DiscoveryMap({ pins, userLat, userLng, onPinPress }: DiscoveryMapProps) {
  const center: [number, number] = [
    userLng ?? -98.5795,
    userLat ?? 39.8283,
  ];

  if (!MAPBOX_ACCESS_TOKEN) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.fallbackTitle}>Map unavailable</Text>
        <Text style={styles.fallbackText}>
          Add EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN to your .env file to enable maps.
        </Text>
        <Text style={styles.fallbackCount}>{pins.length} listings nearby</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapboxGL.MapView style={styles.map} styleURL={MapboxGL.StyleURL.Street}>
        <MapboxGL.Camera
          zoomLevel={userLat ? 11 : 4}
          centerCoordinate={center}
          animationMode="flyTo"
          animationDuration={800}
        />
        {userLat != null && userLng != null && (
          <MapboxGL.PointAnnotation id="user" coordinate={[userLng, userLat]}>
            <View style={styles.userDot} />
          </MapboxGL.PointAnnotation>
        )}
        {pins.map((pin) => (
          <MapboxGL.PointAnnotation
            key={`${pin.type}-${pin.id}`}
            id={`${pin.type}-${pin.id}`}
            coordinate={[pin.lng, pin.lat]}
            onSelected={() => onPinPress?.(pin)}
          >
            <View style={[styles.pin, { backgroundColor: pinColor(pin) }]}>
              <Text style={styles.pinText}>
                {pin.type === 'yard_sale' ? '$' : pin.listingType === 'booth' ? 'B' : 'T'}
              </Text>
            </View>
          </MapboxGL.PointAnnotation>
        ))}
      </MapboxGL.MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  pinText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#2563EB',
    borderWidth: 2,
    borderColor: '#fff',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: COLORS.background,
  },
  fallbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  fallbackText: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  fallbackCount: {
    marginTop: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
});
