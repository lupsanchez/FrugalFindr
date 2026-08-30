import Constants from 'expo-constants';

export const MAPBOX_ACCESS_TOKEN =
  Constants.expoConfig?.extra?.mapboxAccessToken ??
  process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ??
  '';

export const APP_SCHEME = 'frugalfindr';

export const TAG_OPTIONS = [
  'Clothing',
  'Toys',
  'Tools',
  'Furniture',
  'Books',
  'Electronics',
  'Vintage',
  'Baby',
  'Sports',
  'Kitchen',
  'Antiques',
  'Crafts',
  'Jewelry',
  'Home Decor',
  'Garden',
];

export const COLORS = {
  primary: '#2D6A4F',
  primaryLight: '#40916C',
  accent: '#E07A5F',
  background: '#F8F7F4',
  surface: '#FFFFFF',
  text: '#1B1B1B',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
  yardSale: '#E07A5F',
  thriftShop: '#2D6A4F',
  thriftBooth: '#457B9D',
  warning: '#F4A261',
};
