import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { COLORS } from '@/constants/AppConstants';

export function ThemedView({ style, ...props }: ViewProps) {
  return <View style={[styles.container, style]} {...props} />;
}

export function ThemedText({
  style,
  secondary,
  ...props
}: React.ComponentProps<typeof Text> & { secondary?: boolean }) {
  return (
    <Text
      style={[styles.text, secondary && styles.textSecondary, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.background,
  },
  text: {
    color: COLORS.text,
    fontSize: 16,
  },
  textSecondary: {
    color: COLORS.textSecondary,
  },
});
