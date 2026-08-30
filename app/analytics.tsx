import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { LoadingScreen } from '@/components/LoadingScreen';
import { COLORS } from '@/constants/AppConstants';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import type { AnalyticsHeatmapCell } from '@/lib/types/database';

export default function AnalyticsScreen() {
  const { profile } = useAuth();
  const [cells, setCells] = useState<AnalyticsHeatmapCell[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('analytics_heatmap_cells')
        .select('*')
        .order('event_count', { ascending: false })
        .limit(20);

      setCells((data ?? []) as AnalyticsHeatmapCell[]);
      setLoading(false);
    }
    load();
  }, []);

  if (!profile?.location_analytics_opt_in) {
    return (
      <View style={styles.center}>
        <Ionicons name="location-outline" size={48} color={COLORS.textSecondary} />
        <Text style={styles.optInTitle}>Analytics Opt-In Required</Text>
        <Text style={styles.optInText}>
          Enable location analytics in your profile to contribute and view trending thrift areas.
        </Text>
      </View>
    );
  }

  if (loading) return <LoadingScreen message="Loading analytics..." />;

  const totalEvents = cells.reduce((sum, c) => sum + c.event_count, 0);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Thrift Analytics</Text>
      <Text style={styles.subtitle}>
        Aggregated, anonymous trends from opted-in FrugalFindr users
      </Text>

      <View style={styles.statCard}>
        <Text style={styles.statValue}>{totalEvents}</Text>
        <Text style={styles.statLabel}>Total events this week</Text>
      </View>

      <Text style={styles.sectionTitle}>Trending Areas</Text>
      {cells.length === 0 ? (
        <Text style={styles.empty}>
          No aggregated data yet. Check back after the nightly aggregation runs.
        </Text>
      ) : (
        cells.map((cell) => (
          <View key={cell.id} style={styles.cell}>
            <View style={styles.cellHeader}>
              <Text style={styles.cellGeohash}>Area {cell.geohash.slice(0, 6)}</Text>
              <Text style={styles.cellCount}>{cell.event_count} events</Text>
            </View>
            <Text style={styles.cellType}>{cell.event_type.replace('_', ' ')}</Text>
            <Text style={styles.cellPeriod}>
              {cell.period_start} — {cell.period_end}
            </Text>
          </View>
        ))
      )}

      <View style={styles.privacy}>
        <Ionicons name="shield-checkmark" size={20} color={COLORS.primary} />
        <Text style={styles.privacyText}>
          Your individual location is never shown to other users. Only aggregated area trends are displayed.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  optInTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginTop: 16 },
  optInText: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 8 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  subtitle: { color: COLORS.textSecondary, marginBottom: 20, marginTop: 4 },
  statCard: {
    backgroundColor: COLORS.primary,
    padding: 24,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 24,
  },
  statValue: { fontSize: 36, fontWeight: '800', color: '#fff' },
  statLabel: { color: '#fff', opacity: 0.9, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  empty: { color: COLORS.textSecondary, fontStyle: 'italic' },
  cell: {
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cellHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  cellGeohash: { fontWeight: '700', color: COLORS.text },
  cellCount: { fontWeight: '600', color: COLORS.primary },
  cellType: { color: COLORS.textSecondary, marginTop: 4, textTransform: 'capitalize' },
  cellPeriod: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  privacy: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 24,
    padding: 14,
    backgroundColor: COLORS.primary + '15',
    borderRadius: 12,
  },
  privacyText: { flex: 1, color: COLORS.textSecondary, fontSize: 13 },
});
