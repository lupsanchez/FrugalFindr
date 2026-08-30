import { useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LoadingScreen } from '@/components/LoadingScreen';
import { TagSelector } from '@/components/TagSelector';
import { ThriftCard } from '@/components/ThriftCard';
import { YardSaleCard } from '@/components/YardSaleCard';
import { COLORS } from '@/constants/AppConstants';
import { useLocation } from '@/lib/hooks/useLocation';
import { useNearbyThrift } from '@/lib/hooks/useNearbyThrift';
import { useNearbyYardSales } from '@/lib/hooks/useNearbyYardSales';

export default function ListScreen() {
  const { location, loading: locLoading } = useLocation();
  const [tagFilter, setTagFilter] = useState<string[]>([]);

  const lat = location?.latitude ?? null;
  const lng = location?.longitude ?? null;

  const { sales, loading: salesLoading, refetch: refetchSales } = useNearbyYardSales(
    lat,
    lng,
    new Date(),
    tagFilter
  );
  const { listings, loading: thriftLoading, refetch: refetchThrift } = useNearbyThrift(
    lat,
    lng,
    tagFilter
  );

  const refreshing = salesLoading || thriftLoading;

  if (locLoading) {
    return <LoadingScreen message="Getting your location..." />;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Today&apos;s Finds</Text>
        <Text style={styles.subtitle}>
          Yard sale locations appear when the sale is live
        </Text>
        <TagSelector selected={tagFilter} onChange={setTagFilter} />
      </View>

      <FlatList
        data={[
          { type: 'header' as const, id: 'sales-header' },
          ...sales.map((s) => ({ type: 'sale' as const, id: s.id, data: s })),
          { type: 'header' as const, id: 'thrift-header' },
          ...listings.map((l) => ({ type: 'thrift' as const, id: l.id, data: l })),
        ]}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              refetchSales();
              refetchThrift();
            }}
            tintColor={COLORS.primary}
          />
        }
        renderItem={({ item }) => {
          if (item.id === 'sales-header') {
            return (
              <Text style={styles.sectionTitle}>
                Yard Sales ({sales.length})
              </Text>
            );
          }
          if (item.id === 'thrift-header') {
            return (
              <Text style={[styles.sectionTitle, styles.sectionGap]}>
                Thrift Shops & Booths ({listings.length})
              </Text>
            );
          }
          if (item.type === 'sale') {
            return <YardSaleCard sale={item.data} />;
          }
          if (item.type === 'thrift') {
            return <ThriftCard listing={item.data} />;
          }
          return null;
        }}
        ListEmptyComponent={
          !refreshing ? (
            <Text style={styles.empty}>No listings found nearby today.</Text>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    padding: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 8,
  },
  list: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  sectionGap: {
    marginTop: 16,
  },
  empty: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginTop: 40,
  },
});
