import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLORS } from '@/constants/AppConstants';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [homeCity, setHomeCity] = useState('');
  const [homeState, setHomeState] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const complete = async () => {
    if (!user || !displayName.trim()) {
      setError('Please enter a display name.');
      return;
    }

    setLoading(true);
    setError(null);

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        home_city: homeCity.trim() || null,
        home_state: homeState.trim() || null,
      })
      .eq('id', user.id);

    if (updateError) {
      setError(updateError.message);
    } else {
      await refreshProfile();
      router.replace('/(tabs)/map');
    }
    setLoading(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Welcome to FrugalFindr!</Text>
      <Text style={styles.subtitle}>Tell us a bit about yourself to get started.</Text>

      <Input value={displayName} onChangeText={setDisplayName} placeholder="Display name *" />
      <Input value={homeCity} onChangeText={setHomeCity} placeholder="Home city (optional)" />
      <Input value={homeState} onChangeText={setHomeState} placeholder="Home state (optional)" />

      {error && <Text style={styles.error}>{error}</Text>}

      <Button title="Get Started" onPress={complete} loading={loading} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.primary,
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginBottom: 32,
    marginTop: 8,
  },
  error: {
    color: '#DC2626',
    marginBottom: 12,
    textAlign: 'center',
  },
});
