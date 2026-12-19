import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/lib/auth-context';
import { LoadingScreen } from '@/components/LoadingScreen';
import { UserAgreementModal } from '@/components/ui/UserAgreementModal';
import { COLORS } from '@/constants/AppConstants';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, profile, loading, hasAcceptedTerms, refreshTermsStatus, signOut } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [showTermsModal, setShowTermsModal] = useState(false);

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
      } else if (hasAcceptedTerms === false) {
        setShowTermsModal(true);
      } else if (hasAcceptedTerms === true) {
        router.replace('/(tabs)/map');
      }
    }

    if (session && !inAuth && profile?.display_name && hasAcceptedTerms === false) {
      setShowTermsModal(true);
    }
  }, [session, profile, loading, hasAcceptedTerms, segments, router]);

  const handleAcceptTerms = async () => {
    setShowTermsModal(false);
    await refreshTermsStatus();
    router.replace('/(tabs)/map');
  };

  const handleDeclineTerms = async () => {
    setShowTermsModal(false);
    await signOut();
    router.replace('/(auth)/login');
  };

  if (loading || (session && hasAcceptedTerms === null)) {
    return <LoadingScreen message="Starting FrugalFindr..." />;
  }

  return (
    <>
      {children}
      <UserAgreementModal
        visible={showTermsModal}
        onAccept={handleAcceptTerms}
        onDecline={handleDeclineTerms}
      />
    </>
  );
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
