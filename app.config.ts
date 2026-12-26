import type { ExpoConfig } from 'expo/config';

// Public OAuth client IDs only. No client secrets exist for native apps.
// iOS URL scheme is the iOS client ID reversed, e.g. com.googleusercontent.apps.<id>
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const iosUrlScheme = iosClientId
  ? `com.googleusercontent.apps.${iosClientId.replace('.apps.googleusercontent.com', '')}`
  : undefined;

const config: ExpoConfig = {
  name: 'Magpie',
  slug: 'magpie',
  version: '0.4.0',
  orientation: 'default',
  // The Bluesky sign-in comes back to the app through this scheme: the address of the client metadata file read backwards.
  scheme: 'io.github.dodo-tech-hub',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'io.github.dodotechhub.magpie',
  },
  android: {
    package: 'io.github.dodotechhub.magpie',
    versionCode: 5,
    allowBackup: false,
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
    ],
    adaptiveIcon: {
      backgroundColor: '#1F1F1F',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  plugins: [
    iosUrlScheme
      ? ['@react-native-google-signin/google-signin', { iosUrlScheme }]
      : '@react-native-google-signin/google-signin',
    'expo-sqlite',
    ['expo-localization', { supportedLocales: ['en', 'vi', 'es', 'fr', 'pt', 'hi', 'zh-Hant', 'ar'], supportsRTL: false }],
    './plugins/withNoDbBackup',
    // R8 in release builds, kept across prebuild --clean (Google Play requires it).
    ['expo-build-properties', { android: { enableMinifyInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true } }],
    ['expo-splash-screen', { image: './assets/splash-icon.png', backgroundColor: '#1F1F1F', resizeMode: 'contain' }],
    ['expo-notifications', { icon: './assets/notification-icon.png' }],
  ],
};

export default config;
