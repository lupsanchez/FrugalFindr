import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" options={{ title: 'Reset Password', headerShown: true }} />
      <Stack.Screen name="onboarding" />
    </Stack>
  );
}
