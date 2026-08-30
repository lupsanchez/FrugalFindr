import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { COLORS } from '@/constants/AppConstants';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reset = async () => {
    setLoading(true);
    setError(null);
    setMessage(null);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email);
    if (resetError) {
      setError(resetError.message);
    } else {
      setMessage('Check your email for a password reset link.');
    }
    setLoading(false);
  };

  return (
    <>
      <Text style={styles.help}>
        Enter your email and we will send you a link to reset your password.
      </Text>
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
      />
      {error && <Text style={styles.error}>{error}</Text>}
      {message && <Text style={styles.success}>{message}</Text>}
      <Button title="Send Reset Link" onPress={reset} loading={loading} />
    </>
  );
}

const styles = StyleSheet.create({
  help: {
    color: COLORS.textSecondary,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  error: {
    color: '#DC2626',
    marginBottom: 12,
    paddingHorizontal: 16,
  },
  success: {
    color: COLORS.primary,
    marginBottom: 12,
    paddingHorizontal: 16,
  },
});
