import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { COLORS } from '@/constants/AppConstants';
import { ThemedText } from '@/components/ui/Themed';

export function LoadingScreen({ message = 'Loading...' }: { message?: string }) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <ThemedText style={styles.text}>{message}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    gap: 12,
  },
  text: {
    color: COLORS.textSecondary,
  },
});
