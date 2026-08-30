import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/lib/auth-context';
import { LoadingScreen } from '@/components/LoadingScreen';
import { COLORS } from '@/constants/AppConstants';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuth = segments[0] === '(auth)';

    if (!session && !inAuth) {
      router.replace('/(auth)/login');
      return;
    }

    const authSegment = (segments as string[])[1];

    if (session && inAuth && authSegment !== 'onboarding') {
      if (!profile?.display_name) {
        router.replace('/(auth)/onboarding');
      } else {
        router.replace('/(tabs)/map');
      }
    }
  }, [session, profile, loading, segments, router]);

  if (loading) {
    return <LoadingScreen message="Starting FrugalFindr..." />;
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <AuthProvider>
      <AuthGate>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerTintColor: COLORS.primary }}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="yard-sale/new" options={{ title: 'Post Yard Sale', presentation: 'modal' }} />
          <Stack.Screen name="yard-sale/[id]" options={{ title: 'Yard Sale' }} />
          <Stack.Screen name="yard-sale/edit/[id]" options={{ title: 'Edit Yard Sale', presentation: 'modal' }} />
          <Stack.Screen name="thrift/new" options={{ title: 'Post Thrift Listing', presentation: 'modal' }} />
          <Stack.Screen name="thrift/[id]" options={{ title: 'Thrift Listing' }} />
          <Stack.Screen name="thrift/edit/[id]" options={{ title: 'Edit Listing', presentation: 'modal' }} />
          <Stack.Screen name="upgrade" options={{ title: 'Upgrade to Premium', presentation: 'modal' }} />
          <Stack.Screen name="analytics" options={{ title: 'Thrift Analytics' }} />
        </Stack>
      </AuthGate>
    </AuthProvider>
  );
}
