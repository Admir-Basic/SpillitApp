import Constants from 'expo-constants';
import { z } from 'zod';

/**
 * Public runtime env. EXPO_PUBLIC_* variables are inlined at build time, so they
 * must be read with static `process.env.EXPO_PUBLIC_X` access.
 * Prices, rewards and limits do NOT belong here — they come from GET /v1/config.
 */
const OptionalKey = z
  .string()
  .trim()
  .min(1)
  .optional();

const EnvSchema = z.object({
  apiUrl: z.url(),
  wsUrl: z.url().optional(),
  /** RevenueCat public SDK keys (optional — without them real-money purchases are disabled). */
  revenueCatAndroidKey: OptionalKey,
  revenueCatIosKey: OptionalKey,
  /** AdMob rewarded ad unit (optional — Google's TEST unit outside production, ads off in production without it). */
  admobRewardedId: z
    .string()
    .trim()
    .regex(/^ca-app-pub-\d+\/\d+$/, 'expected ca-app-pub-<publisher>/<unit>')
    .optional(),
  /** App Store page (https://apps.apple.com/app/id…) for the force-update screen; without it iOS shows no store button. */
  iosAppStoreUrl: z.url().optional(),
});

const DEFAULT_API_URL = 'http://localhost:4000';

const raw = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL || undefined,
  wsUrl: process.env.EXPO_PUBLIC_WS_URL || undefined,
  revenueCatAndroidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || undefined,
  revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || undefined,
  admobRewardedId: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID || undefined,
  iosAppStoreUrl: process.env.EXPO_PUBLIC_IOS_APP_STORE_URL || undefined,
};

const parsed = EnvSchema.safeParse({ ...raw, apiUrl: raw.apiUrl ?? DEFAULT_API_URL });

if (!parsed.success) {
  console.warn('[env] Invalid EXPO_PUBLIC_* variables, using defaults.', z.prettifyError(parsed.error));
}

const data = parsed.success
  ? parsed.data
  : {
      apiUrl: DEFAULT_API_URL,
      wsUrl: undefined,
      revenueCatAndroidKey: undefined,
      revenueCatIosKey: undefined,
      admobRewardedId: undefined,
      iosAppStoreUrl: undefined,
    };

/** development | preview | production — from APP_VARIANT at build time (app.config.ts → extra.appVariant). */
const appVariant =
  (Constants.expoConfig?.extra as { appVariant?: string } | undefined)?.appVariant ?? 'development';

const trim = (u: string) => u.replace(/\/+$/, '');
const isProduction = appVariant === 'production';
/** Test builds only: server address set in the app (the PC's LAN IP changes between networks). */
let apiUrlOverride: string | null = null;

/** Test builds: point the app at another API server without rebuilding (Settings / error screen). No-op in production. */
export function setApiUrlOverride(url: string | null): void {
  apiUrlOverride = !isProduction && url ? trim(url) : null;
}

export const env = {
  get apiUrl(): string {
    return apiUrlOverride ?? trim(data.apiUrl);
  },
  get wsUrl(): string {
    return apiUrlOverride ?? trim(data.wsUrl ?? data.apiUrl);
  },
  /** The address baked into this build (EXPO_PUBLIC_API_URL). */
  defaultApiUrl: trim(data.apiUrl),
  revenueCatAndroidKey: data.revenueCatAndroidKey,
  revenueCatIosKey: data.revenueCatIosKey,
  admobRewardedId: data.admobRewardedId,
  iosAppStoreUrl: data.iosAppStoreUrl,
  appVariant,
  /** Store build: never fall back to Google's test ad units. */
  isProduction,
};
