import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import { COLORS } from '@/constants/AppConstants';

export function Input(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={COLORS.textSecondary}
      style={[styles.input, props.style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 12,
  },
});
