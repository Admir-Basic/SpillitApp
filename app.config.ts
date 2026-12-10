import type { ConfigContext, ExpoConfig } from 'expo/config';

const BRAND_BG = '#120D24'; // palette.dark.bg — PLAN.md §12.2
const BRAND_PRIMARY = '#7B5CFF'; // palette.dark.primary — notification accent (Android)
const INVITE_HOST = 'spillit.app';
/** iOS App Group shared with the widget extension — same value in src/features/widget/store.ts and targets/widget/. */
const WIDGET_APP_GROUP = 'group.app.spillit.mobile';
/** EAS project @wipiii/spillit (push tokens, cloud builds). Not a secret; EAS_PROJECT_ID overrides it. */
const EAS_PROJECT_ID = process.env.EAS_PROJECT_ID || '0dfe0ce6-5ef9-406b-b64a-313e2bcd59b6';
/** development | preview | production (set per profile in eas.json). Non-production builds may call a plain-http LAN API. */
const APP_VARIANT = process.env.APP_VARIANT ?? 'development';
const IS_PRODUCTION = APP_VARIANT === 'production';

/**
 * AdMob app ids (PLAN.md §7.4). Non-production builds fall back to Google's public TEST app ids; a store build
 * must get the real ones from env (ADMOB_ANDROID_APP_ID / ADMOB_IOS_APP_ID) — fail the build instead of shipping test ids.
 */
const ADMOB_TEST_ANDROID_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const ADMOB_TEST_IOS_APP_ID = 'ca-app-pub-3940256099942544~1458002511';
function admobAppId(name: 'ADMOB_ANDROID_APP_ID' | 'ADMOB_IOS_APP_ID', testId: string): string {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (IS_PRODUCTION) throw new Error(`[app.config] ${name} is required for production builds (real AdMob app id).`);
  return testId;
}
const ADMOB_ANDROID_APP_ID = admobAppId('ADMOB_ANDROID_APP_ID', ADMOB_TEST_ANDROID_APP_ID);
const ADMOB_IOS_APP_ID = admobAppId('ADMOB_IOS_APP_ID', ADMOB_TEST_IOS_APP_ID);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Spillit',
  slug: 'spillit',
  owner: 'wipiii',
  scheme: 'spillit',
  version: '1.0.0',
  platforms: ['ios', 'android'],
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: BRAND_BG,
  ios: {
    bundleIdentifier: 'app.spillit.mobile',
    // Universal links: https://spillit.app/j/<code> (needs apple-app-site-association on spillit-web).
    associatedDomains: [`applinks:${INVITE_HOST}`],
    // Signs the app and the widget extension (targets/widget). Not a secret; needed for iOS builds only.
    ...(process.env.APPLE_TEAM_ID ? { appleTeamId: process.env.APPLE_TEAM_ID } : {}),
    // Shared container the app writes the widget JSON into (src/features/widget/store.ts → WIDGET_APP_GROUP).
    entitlements: { 'com.apple.security.application-groups': [WIDGET_APP_GROUP] },
  },
  android: {
    package: 'app.spillit.mobile',
    adaptiveIcon: {
      backgroundColor: BRAND_BG,
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // App links: https://spillit.app/j/<code> (needs /.well-known/assetlinks.json on spillit-web).
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: INVITE_HOST, pathPrefix: '/j' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  plugins: [
    'expo-router',
    // Test builds talk to the local API over http://<LAN IP>:4000; production stays https-only.
    [
      'expo-build-properties',
      {
        android: {
          usesCleartextTraffic: !IS_PRODUCTION,
          // Release builds run R8: keep Room's generated *_Impl classes (WorkManager, pulled in by AdMob),
          // otherwise the app crashes on start ("Failed to create an instance of androidx.work.impl.WorkDatabase").
          extraProguardRules: [
            '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
            '-keep class androidx.work.impl.WorkDatabase_Impl { *; }',
            '-keep class androidx.work.** { *; }',
            // Home-screen widgets (react-native-android-widget ships no consumer rules): the library resolves widgets by
            // the provider's class name and WorkManager stores its worker's class name → keep both un-renamed.
            '-keep class com.reactnativeandroidwidget.** { *; }',
            '-keep class app.spillit.mobile.widget.** { *; }',
          ].join('\n'),
        },
      },
    ],
    'expo-localization',
    'expo-secure-store',
    'expo-sharing',
    '@react-native-community/datetimepicker',
    // Transparent (edge-to-edge) nav bar; button color follows the in-app theme (<NavigationBar> in app/_layout.tsx).
    ['expo-navigation-bar', { enforceContrast: false }],
    [
      'expo-notifications',
      {
        color: BRAND_PRIMARY,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Spillit uses your photos so you can pick a profile picture.',
        cameraPermission: 'Spillit uses the camera so you can take a profile picture.',
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      {
        backgroundColor: BRAND_BG,
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
        dark: { backgroundColor: BRAND_BG },
      },
    ],
    // Rewarded videos for coins (PLAN.md §7.4). Code: src/features/ads/.
    ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, iosAppId: ADMOB_IOS_APP_ID }],
    // iOS ATT prompt, asked after the UMP consent form and before the first ad request.
    [
      'expo-tracking-transparency',
      {
        userTrackingPermission:
          'Spillit uses this to show you more relevant videos when you choose to watch one for free coins.',
      },
    ],
    // Home-screen widgets (PLAN.md §3.18). Android: react-native-android-widget (providers, fonts, localized picker
    // texts) — code in src/features/widget/, headless task registered in index.ts.
    './plugins/withSpillitWidgets',
    // iOS: WidgetKit extension from targets/widget/ (SwiftUI), linked on `expo prebuild -p ios`; no effect on Android.
    '@bacons/apple-targets',
  ],
  extra: {
    ...config.extra,
    eas: { projectId: EAS_PROJECT_ID },
    /** Read by src/config/env.ts (test ad units only outside production). */
    appVariant: APP_VARIANT,
  },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
});
