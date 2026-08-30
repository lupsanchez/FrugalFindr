import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'FrugalFindr',
  slug: 'frugalfindr',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'frugalfindr',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.frugalfindr.app',
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'FrugalFindr uses your location to show nearby yard sales and thrift stores.',
      NSCameraUsageDescription: 'FrugalFindr uses the camera to add photos to your listings.',
      NSPhotoLibraryUsageDescription:
        'FrugalFindr uses your photo library to add images to listings.',
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#2D6A4F',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    package: 'com.frugalfindr.app',
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'],
  },
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        resizeMode: 'contain',
        backgroundColor: '#F8F7F4',
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'FrugalFindr uses your location to show nearby yard sales and thrift stores.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'FrugalFindr uses your photos to add images to listings.',
      },
    ],
    [
      '@rnmapbox/maps',
      {
        RNMapboxMapsDownloadToken: process.env.MAPBOX_DOWNLOAD_TOKEN,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    mapboxAccessToken: process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
    stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
    siteUrl: process.env.EXPO_PUBLIC_SITE_URL ?? 'https://frugalfindr.com',
    eas: {
      projectId: process.env.EAS_PROJECT_ID ?? 'frugalfindr',
    },
  },
  updates: {
    fallbackToCacheTimeout: 0,
  },
  runtimeVersion: {
    policy: 'appVersion',
  },
});
