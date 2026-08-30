# Native builds (EAS)

FrugalFindr uses Mapbox (`@rnmapbox/maps`), which **requires a development or production build**. Expo Go will not work for maps.

## Prerequisites

1. Expo account: `npx eas-cli login`
2. Apple Developer account ($99/yr)
3. Google Play Console account ($25)
4. EAS secrets for Mapbox download token:

```bash
npx eas secret:create --name MAPBOX_DOWNLOAD_TOKEN --value sk.your_secret --scope project
npx eas secret:create --name EXPO_PUBLIC_SUPABASE_URL --value https://nusiippzzxxtkitbeqfb.supabase.co --scope project
npx eas secret:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value your_key --scope project
npx eas secret:create --name EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN --value pk.your_token --scope project
```

## Build commands

```bash
# Development client (device debugging)
npx eas build --profile development --platform ios
npx eas build --profile development --platform android

# Internal preview (TestFlight / APK)
npx eas build --profile preview --platform all

# Store production
npx eas build --profile production --platform all
npx eas submit --profile production --platform ios
npx eas submit --profile production --platform android
```

## Local native (optional)

```bash
npx expo prebuild
npx expo run:ios
npx expo run:android
```

## Testing notes

- Press `s` in the Expo CLI to switch to **development build** mode.
- Install the development build on device before scanning the QR code.
- TestFlight: add internal testers in App Store Connect after first iOS preview/production build.
- Android: upload APK/AAB to Play Console → Internal testing track.
