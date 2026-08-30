import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { COLORS } from '@/constants/AppConstants';
import { geocodeAddress } from '@/lib/api';
import type { GeocodeResult } from '@/lib/types/database';

interface AddressInputProps {
  onGeocoded: (result: GeocodeResult) => void;
  initialQuery?: string;
}

export function AddressInput({ onGeocoded, initialQuery = '' }: AddressInputProps) {
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GeocodeResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGeocode = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);

    const geocoded = await geocodeAddress(query.trim());
    if (geocoded) {
      setResult(geocoded);
      onGeocoded(geocoded);
    } else {
      setError('Could not find that address. Try a more specific search.');
      setResult(null);
    }
    setLoading(false);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Address</Text>
      <Input
        value={query}
        onChangeText={setQuery}
        placeholder="123 Main St, Springfield, IL"
        onSubmitEditing={handleGeocode}
      />
      <Button title="Look up address" onPress={handleGeocode} loading={loading} />
      {error && <Text style={styles.error}>{error}</Text>}
      {result && (
        <View style={styles.result}>
          <Text style={styles.resultText}>{result.address_line}</Text>
          <Text style={styles.resultSub}>
            {result.city}, {result.state} {result.postal_code}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
  },
  error: {
    color: '#DC2626',
    fontSize: 13,
    marginTop: 4,
  },
  result: {
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryLight,
    marginTop: 8,
  },
  resultText: {
    fontWeight: '600',
    color: COLORS.text,
  },
  resultSub: {
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});
