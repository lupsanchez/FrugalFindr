import { Ionicons } from '@expo/vector-icons';
import MapboxGL from '@rnmapbox/maps';
import * as Location from 'expo-location';
import { Link, Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LoadingScreen } from '@/components/LoadingScreen';
import { COLORS, MAPBOX_ACCESS_TOKEN } from '@/constants/AppConstants';
import { formatDistance, haversineDistanceM } from '@/lib/geo';
import { useNearbyThrift } from '@/lib/hooks/useNearbyThrift';
import { useNearbyYardSales } from '@/lib/hooks/useNearbyYardSales';
import type { ThriftListingPublic, YardSalePublic } from '@/lib/types/database';

if (MAPBOX_ACCESS_TOKEN) {
  MapboxGL.setAccessToken(MAPBOX_ACCESS_TOKEN);
}

const MAX_STOPS = 24;
const GOOGLE_MAPS_WAYPOINT_LIMIT = 9;

interface RouteStop {
  id: string;
  type: 'yard_sale' | 'thrift';
  title: string;
  city: string;
  lat: number | null;
  lng: number | null;
  locationVisible: boolean;
}

interface RouteSegment {
  distance: number;
  duration: number;
}

interface RouteData {
  totalDistance: number;
  totalDuration: number;
  segments: RouteSegment[];
  geometry: GeoJSON.LineString;
  isFallback?: boolean;
}

export default function RoutesScreen() {
  const router = useRouter();
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [selectedStops, setSelectedStops] = useState<RouteStop[]>([]);
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const requestCounterRef = useRef(0);

  const lat = userLocation?.lat ?? null;
  const lng = userLocation?.lng ?? null;

  const { sales, loading: salesLoading } = useNearbyYardSales(lat, lng);
  const { listings, loading: thriftLoading } = useNearbyThrift(lat, lng);

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Required', 'Location access is needed to plan routes.');
          setLocationLoading(false);
          return;
        }

        const location = await Location.getCurrentPositionAsync({});
        setUserLocation({
          lat: location.coords.latitude,
          lng: location.coords.longitude,
        });
      } catch (error) {
        console.error('Error getting location:', error);
        Alert.alert('Location Error', 'Could not get your current location.');
      } finally {
        setLocationLoading(false);
      }
    })();
  }, []);

  const availableStops = useMemo(() => {
    const stops: RouteStop[] = [];

    for (const sale of sales) {
      const isVisible = sale.location_visible && sale.display_lat != null && sale.display_lng != null;
      stops.push({
        id: sale.id,
        type: 'yard_sale',
        title: sale.title,
        city: sale.city,
        lat: isVisible ? sale.display_lat : null,
        lng: isVisible ? sale.display_lng : null,
        locationVisible: isVisible,
      });
    }

    for (const listing of listings) {
      stops.push({
        id: listing.id,
        type: 'thrift',
        title: listing.name,
        city: listing.city,
        lat: listing.lat,
        lng: listing.lng,
        locationVisible: true,
      });
    }

    return stops.filter((s) => !selectedStops.some((sel) => sel.id === s.id));
  }, [sales, listings, selectedStops]);

  const fetchMapboxRoute = useCallback(
    async (stops: RouteStop[], requestId: number) => {
      if (!userLocation) return null;
      if (stops.length === 0) return null;

      const validStops = stops.filter((s) => s.locationVisible && s.lat != null && s.lng != null);
      if (validStops.length === 0) return null;

      const coordinates = [
        [userLocation.lng, userLocation.lat],
        ...validStops.map((s) => [s.lng!, s.lat!]),
      ];

      const coordinatesStr = coordinates.map((c) => c.join(',')).join(';');

      try {
        const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinatesStr}?geometries=geojson&overview=full&steps=false&access_token=${MAPBOX_ACCESS_TOKEN}`;
        const response = await fetch(url);

        if (!response.ok) {
          console.warn('Mapbox Directions API failed with status:', response.status);
          return null;
        }

        if (requestCounterRef.current !== requestId) {
          return null;
        }

        const data = await response.json();

        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const segments: RouteSegment[] = [];

          for (const leg of route.legs) {
            segments.push({
              distance: leg.distance,
              duration: leg.duration,
            });
          }

          return {
            totalDistance: route.distance,
            totalDuration: route.duration,
            segments,
            geometry: route.geometry,
            isFallback: false,
          };
        }
      } catch (error) {
        console.warn('Mapbox Directions API failed, falling back to straight-line:', error);
      }

      return null;
    },
    [userLocation]
  );

  const calculateFallbackRoute = useCallback(
    (stops: RouteStop[]) => {
      if (!userLocation) return null;

      const validStops = stops.filter((s) => s.locationVisible && s.lat != null && s.lng != null);
      if (validStops.length === 0) return null;

      let currentLat = userLocation.lat;
      let currentLng = userLocation.lng;
      let totalDistance = 0;
      let totalDuration = 0;
      const segments: RouteSegment[] = [];

      for (const stop of validStops) {
        const dist = haversineDistanceM(currentLat, currentLng, stop.lat!, stop.lng!);
        const duration = dist / 11;
        totalDistance += dist;
        totalDuration += duration;
        segments.push({ distance: dist, duration });
        currentLat = stop.lat!;
        currentLng = stop.lng!;
      }

      const lineCoordinates: [number, number][] = [
        [userLocation.lng, userLocation.lat],
        ...validStops.map((s): [number, number] => [s.lng!, s.lat!]),
      ];

      return {
        totalDistance,
        totalDuration,
        segments,
        geometry: {
          type: 'LineString' as const,
          coordinates: lineCoordinates,
        },
        isFallback: true,
      };
    },
    [userLocation]
  );

  const updateRoute = useCallback(
    async (stops: RouteStop[]) => {
      if (stops.length === 0) {
        setRouteData(null);
        return;
      }

      setRouteLoading(true);
      const requestId = ++requestCounterRef.current;

      let route = await fetchMapboxRoute(stops, requestId);

      if (requestCounterRef.current !== requestId) {
        return;
      }

      if (!route) {
        route = calculateFallbackRoute(stops);
      }

      setRouteData(route);
      setRouteLoading(false);
    },
    [fetchMapboxRoute, calculateFallbackRoute]
  );

  useEffect(() => {
    updateRoute(selectedStops);
  }, [selectedStops, updateRoute]);

  const handleAddStop = (stop: RouteStop) => {
    if (!stop.locationVisible) {
      Alert.alert(
        'Location Unavailable',
        `The exact location for "${stop.title}" in ${stop.city} is not yet visible. It will become available during its active hours.`
      );
      return;
    }

    if (selectedStops.length >= MAX_STOPS) {
      Alert.alert(
        'Maximum Stops Reached',
        `You can add up to ${MAX_STOPS} stops. Remove a stop before adding another.`
      );
      return;
    }

    setSelectedStops((prev) => [...prev, stop]);
    setShowAddPanel(false);
  };

  const handleRemoveStop = (id: string) => {
    setSelectedStops((prev) => prev.filter((s) => s.id !== id));
  };

  const handleReorderStop = (fromIndex: number, toIndex: number) => {
    setSelectedStops((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(fromIndex, 1);
      updated.splice(toIndex, 0, moved);
      return updated;
    });
  };

  const handleStartNavigation = () => {
    if (!userLocation) {
      Alert.alert('Error', 'Your location is not available.');
      return;
    }

    const validStops = selectedStops.filter(
      (s) => s.locationVisible && s.lat != null && s.lng != null
    );

    if (validStops.length === 0) {
      Alert.alert('No Stops', 'Please add stops with visible locations to start navigation.');
      return;
    }

    if (validStops.length > GOOGLE_MAPS_WAYPOINT_LIMIT + 1) {
      Alert.alert(
        'Too Many Stops',
        `Google Maps supports up to ${GOOGLE_MAPS_WAYPOINT_LIMIT + 1} stops. Please remove ${validStops.length - GOOGLE_MAPS_WAYPOINT_LIMIT - 1} stop${validStops.length - GOOGLE_MAPS_WAYPOINT_LIMIT - 1 > 1 ? 's' : ''} to navigate the full route.`
      );
      return;
    }

    const destination = validStops[validStops.length - 1];
    const destLatLng = `${destination.lat},${destination.lng}`;

    let url: string;
    if (validStops.length === 1) {
      url = `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${destLatLng}&travelmode=driving`;
    } else {
      const middleStops = validStops.slice(0, -1);
      const waypointsStr = middleStops.map((s) => `${s.lat},${s.lng}`).join('%7C');
      url = `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${destLatLng}&waypoints=${waypointsStr}&travelmode=driving`;
    }

    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open Google Maps.');
    });
  };

  const handleNavigateToNextStop = () => {
    if (!userLocation) {
      Alert.alert('Error', 'Your location is not available.');
      return;
    }

    const validStops = selectedStops.filter(
      (s) => s.locationVisible && s.lat != null && s.lng != null
    );

    if (validStops.length === 0) {
      Alert.alert('No Stops', 'Please add stops with visible locations to navigate.');
      return;
    }

    const nextStop = validStops[0];
    const destLatLng = `${nextStop.lat},${nextStop.lng}`;

    let url: string;
    if (Platform.OS === 'ios') {
      url = `maps:0,0?daddr=${destLatLng}&dirflg=d`;
    } else if (Platform.OS === 'android') {
      url = `google.navigation:q=${destLatLng}`;
    } else {
      url = `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${destLatLng}&travelmode=driving`;
    }

    Linking.openURL(url).catch(() => {
      Alert.alert('Error', 'Could not open navigation app.');
    });
  };

  if (locationLoading) {
    return <LoadingScreen message="Getting your location..." />;
  }

  if (!userLocation) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Routes', headerBackVisible: true }} />
        <View style={styles.errorContainer}>
          <Ionicons name="location-outline" size={48} color={COLORS.textSecondary} />
          <Text style={styles.errorTitle}>Location Required</Text>
          <Text style={styles.errorText}>Location access is needed to plan routes.</Text>
        </View>
      </View>
    );
  }

  if (!MAPBOX_ACCESS_TOKEN) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: 'Routes', headerBackVisible: true }} />
        <View style={styles.errorContainer}>
          <Ionicons name="map-outline" size={48} color={COLORS.textSecondary} />
          <Text style={styles.errorTitle}>Map Unavailable</Text>
          <Text style={styles.errorText}>
            Add EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN to your .env file to enable routing.
          </Text>
        </View>
      </View>
    );
  }

  const mapCenter: [number, number] = [userLocation.lng, userLocation.lat];
  const validStops = selectedStops.filter((s) => s.locationVisible && s.lat != null && s.lng != null);

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Routes',
          headerBackVisible: true,
          headerRight: () => (
            <Link href="/(tabs)/map" asChild>
              <Pressable>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </Pressable>
            </Link>
          ),
        }}
      />

      <View style={styles.mapContainer}>
        <MapboxGL.MapView style={styles.map} styleURL={MapboxGL.StyleURL.Street}>
          <MapboxGL.Camera
            zoomLevel={validStops.length > 0 ? 11 : 12}
            centerCoordinate={mapCenter}
            animationMode="flyTo"
            animationDuration={800}
          />

          <MapboxGL.PointAnnotation id="user" coordinate={mapCenter}>
            <View style={styles.userDot} />
          </MapboxGL.PointAnnotation>

          {validStops.map((stop, index) => (
            <MapboxGL.PointAnnotation
              key={stop.id}
              id={stop.id}
              coordinate={[stop.lng!, stop.lat!]}
            >
              <View
                style={[
                  styles.stopMarker,
                  {
                    backgroundColor:
                      stop.type === 'yard_sale' ? COLORS.yardSale : COLORS.thriftShop,
                  },
                ]}
              >
                <Text style={styles.stopMarkerText}>{index + 1}</Text>
              </View>
            </MapboxGL.PointAnnotation>
          ))}

          {routeData && routeData.geometry && (
            <MapboxGL.ShapeSource id="route" shape={routeData.geometry}>
              <MapboxGL.LineLayer
                id="routeLine"
                style={{
                  lineColor: COLORS.primary,
                  lineWidth: 4,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
            </MapboxGL.ShapeSource>
          )}
        </MapboxGL.MapView>
      </View>

      <View style={styles.panel}>
        {routeLoading && (
          <View style={styles.routeInfo}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.routeInfoText}>Calculating route...</Text>
          </View>
        )}

        {!routeLoading && routeData && (
          <View style={styles.routeInfo}>
            <View style={styles.routeStat}>
              <Text style={styles.routeStatValue}>
                {routeData.isFallback ? '~' : ''}
                {formatDistance(routeData.totalDistance)}
              </Text>
              <Text style={styles.routeStatLabel}>
                {routeData.isFallback ? 'Approx Distance' : 'Total Distance'}
              </Text>
            </View>
            <View style={styles.routeStat}>
              <Text style={styles.routeStatValue}>
                {routeData.isFallback ? '~' : ''}
                {Math.round(routeData.totalDuration / 60)} min
              </Text>
              <Text style={styles.routeStatLabel}>
                {routeData.isFallback ? 'Approx Time' : 'Estimated Time'}
              </Text>
            </View>
            <View style={styles.routeStat}>
              <Text style={styles.routeStatValue}>{validStops.length}</Text>
              <Text style={styles.routeStatLabel}>Stops</Text>
            </View>
          </View>
        )}

        {selectedStops.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="map-outline" size={40} color={COLORS.textSecondary} />
            <Text style={styles.emptyText}>No stops added yet</Text>
            <Text style={styles.emptySubtext}>
              Add yard sales or thrift stores to plan your route
            </Text>
          </View>
        )}

        {selectedStops.length > 0 && (
          <ScrollView style={styles.stopsList}>
            {selectedStops.map((stop, index) => (
              <View key={stop.id} style={styles.stopItem}>
                <View style={styles.stopNumber}>
                  <Text style={styles.stopNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.stopContent}>
                  <Text style={styles.stopTitle} numberOfLines={1}>
                    {stop.title}
                  </Text>
                  <Text style={styles.stopCity}>{stop.city}</Text>
                  {!stop.locationVisible && (
                    <Text style={styles.stopWarning}>Location not yet visible</Text>
                  )}
                </View>
                <View style={styles.stopActions}>
                  {index > 0 && (
                    <Pressable onPress={() => handleReorderStop(index, index - 1)}>
                      <Ionicons name="arrow-up" size={20} color={COLORS.textSecondary} />
                    </Pressable>
                  )}
                  {index < selectedStops.length - 1 && (
                    <Pressable onPress={() => handleReorderStop(index, index + 1)}>
                      <Ionicons name="arrow-down" size={20} color={COLORS.textSecondary} />
                    </Pressable>
                  )}
                  <Pressable onPress={() => handleRemoveStop(stop.id)}>
                    <Ionicons name="close-circle" size={20} color={COLORS.accent} />
                  </Pressable>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        <View style={styles.actions}>
          <Pressable
            style={[styles.button, styles.buttonSecondary]}
            onPress={() => setShowAddPanel(true)}
          >
            <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
            <Text style={styles.buttonSecondaryText}>
              Add Stop {selectedStops.length > 0 && `(${selectedStops.length}/${MAX_STOPS})`}
            </Text>
          </Pressable>

          {validStops.length > 0 && (
            <>
              <Pressable
                style={[styles.button, styles.buttonPrimary]}
                onPress={handleStartNavigation}
              >
                <Ionicons name="map" size={20} color="#fff" />
                <Text style={styles.buttonPrimaryText}>Full Route</Text>
              </Pressable>

              <Pressable
                style={[styles.button, styles.buttonPrimary]}
                onPress={handleNavigateToNextStop}
              >
                <Ionicons name="navigate" size={20} color="#fff" />
                <Text style={styles.buttonPrimaryText}>Next Stop</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>

      {showAddPanel && (
        <View style={styles.addPanel}>
          <View style={styles.addPanelHeader}>
            <Text style={styles.addPanelTitle}>Add Stop</Text>
            <Pressable onPress={() => setShowAddPanel(false)}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </Pressable>
          </View>

          {salesLoading || thriftLoading ? (
            <View style={styles.addPanelLoading}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.addPanelLoadingText}>Loading nearby locations...</Text>
            </View>
          ) : (
            <ScrollView style={styles.addPanelList}>
              {availableStops.length === 0 && (
                <Text style={styles.addPanelEmpty}>
                  No available stops nearby. Check the Map or Today tabs to explore more listings.
                </Text>
              )}
              {availableStops.map((stop) => (
                <Pressable
                  key={stop.id}
                  style={styles.addPanelItem}
                  onPress={() => handleAddStop(stop)}
                >
                  <View
                    style={[
                      styles.addPanelDot,
                      {
                        backgroundColor:
                          stop.type === 'yard_sale' ? COLORS.yardSale : COLORS.thriftShop,
                      },
                    ]}
                  />
                  <View style={styles.addPanelContent}>
                    <Text style={styles.addPanelItemTitle} numberOfLines={1}>
                      {stop.title}
                    </Text>
                    <Text style={styles.addPanelItemCity}>{stop.city}</Text>
                    {!stop.locationVisible && (
                      <Text style={styles.addPanelItemWarning}>Location not yet visible</Text>
                    )}
                  </View>
                  <Ionicons name="add-circle-outline" size={24} color={COLORS.primary} />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  mapContainer: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#2563EB',
    borderWidth: 2,
    borderColor: '#fff',
  },
  stopMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  stopMarkerText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 14,
  },
  panel: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '50%',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  routeInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  routeInfoText: {
    marginLeft: 8,
    fontSize: 14,
    color: COLORS.text,
  },
  routeStat: {
    alignItems: 'center',
  },
  routeStatValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  routeStatLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
  },
  stopsList: {
    maxHeight: 200,
  },
  stopItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  stopNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stopNumberText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  stopContent: {
    flex: 1,
  },
  stopTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  stopCity: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  stopWarning: {
    fontSize: 12,
    color: COLORS.warning,
    marginTop: 2,
  },
  stopActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actions: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
  },
  buttonPrimary: {
    backgroundColor: COLORS.primary,
  },
  buttonPrimaryText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonSecondary: {
    backgroundColor: COLORS.background,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  buttonSecondaryText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  addPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.surface,
  },
  addPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  addPanelTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  addPanelLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
  addPanelLoadingText: {
    marginLeft: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  addPanelList: {
    flex: 1,
  },
  addPanelEmpty: {
    textAlign: 'center',
    padding: 40,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  addPanelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  addPanelDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  addPanelContent: {
    flex: 1,
  },
  addPanelItemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  addPanelItemCity: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  addPanelItemWarning: {
    fontSize: 12,
    color: COLORS.warning,
    marginTop: 2,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 16,
  },
  errorText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
});
