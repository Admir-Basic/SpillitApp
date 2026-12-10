/**
 * AdMob rewarded videos for coins (PLAN.md §7.4) — the only ad format we show (no interstitials, never before voting).
 *
 * - The SDK is imported lazily; any failure (no native module, consent error, no fill) only makes the
 *   "Watch a video" button fail gracefully — it never crashes the app.
 * - Consent first: UMP (`AdsConsent.requestInfoUpdate` + `loadAndShowConsentFormIfRequired`), then the iOS ATT
 *   prompt, then `initialize()`. No ad request while `canRequestAds` is false.
 * - Ad unit: EXPO_PUBLIC_ADMOB_REWARDED_ID; outside production Google's TEST rewarded unit. Production without
 *   an id = ads off.
 * - `serverSideVerificationOptions.userId` = our user id → AdMob SSV callback (/webhooks/admob-ssv) grants the coins.
 */
import { Platform } from 'react-native';

import { env } from '@/config/env';

type AdsModule = typeof import('react-native-google-mobile-ads');

const LOAD_TIMEOUT_MS = 30_000;

let ready: Promise<AdsModule | null> | null = null;

export class AdsUnavailableError extends Error {
  constructor(reason: string) {
    super(`Ads unavailable: ${reason}`);
    this.name = 'AdsUnavailableError';
  }
}

/** Rewarded ad unit for this build, or null when ads are off (production without an id). */
function rewardedUnitId(ads: AdsModule): string | null {
  if (env.admobRewardedId) return env.admobRewardedId;
  if (env.isProduction) return null;
  return ads.TestIds.REWARDED || null;
}

/** Rewarded ads can be offered in this build at all (cheap check, no SDK load). */
export const rewardedAdsConfigured =
  (Platform.OS === 'android' || Platform.OS === 'ios') && (!env.isProduction || !!env.admobRewardedId);

async function askTrackingPermission(): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    const att = await import('expo-tracking-transparency');
    const current = await att.getTrackingPermissionsAsync();
    if (current.status === 'undetermined' && current.canAskAgain) await att.requestTrackingPermissionsAsync();
  } catch (err) {
    console.warn('[ads] ATT prompt failed', err);
  }
}

/** Consent (UMP) → ATT → SDK init, once per app run. Resolves null when ads can't be requested. */
function prepareAds(): Promise<AdsModule | null> {
  if (ready) return ready;
  ready = (async () => {
    if (!rewardedAdsConfigured) return null;
    try {
      const ads = await import('react-native-google-mobile-ads');
      try {
        await ads.AdsConsent.requestInfoUpdate();
        await ads.AdsConsent.loadAndShowConsentFormIfRequired();
      } catch (err) {
        // Consent info failing (offline…) doesn't block: canRequestAds below decides.
        console.warn('[ads] consent update failed', err);
      }
      const info = await ads.AdsConsent.getConsentInfo();
      if (!info.canRequestAds) return null;
      await askTrackingPermission();
      await ads.default().initialize();
      return ads;
    } catch (err) {
      console.warn('[ads] AdMob unavailable', err);
      return null;
    }
  })();
  // Allow another try later (e.g. consent given next time / network back).
  void ready.then((r) => {
    if (!r) ready = null;
  });
  return ready;
}

export type RewardedResult = 'earned' | 'dismissed';

/**
 * Loads and shows one rewarded video. Resolves 'earned' if the user watched it to the reward, 'dismissed' if they
 * closed it early. Rejects with AdsUnavailableError / load errors.
 */
export async function showRewardedAd(userId: string): Promise<RewardedResult> {
  const ads = await prepareAds();
  if (!ads) throw new AdsUnavailableError('not ready');
  const unitId = rewardedUnitId(ads);
  if (!unitId) throw new AdsUnavailableError('no ad unit');

  const ad = ads.RewardedAd.createForAdRequest(unitId, {
    serverSideVerificationOptions: { userId },
  });

  return new Promise<RewardedResult>((resolve, reject) => {
    let earned = false;
    let settled = false;
    const unsubs: (() => void)[] = [];
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const off of unsubs) off();
      fn();
    };
    const timer = setTimeout(() => finish(() => reject(new AdsUnavailableError('load timeout'))), LOAD_TIMEOUT_MS);

    unsubs.push(
      ad.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
        clearTimeout(timer);
        ad.show().catch((err: unknown) => finish(() => reject(err)));
      }),
      ad.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
      ad.addAdEventListener(ads.AdEventType.CLOSED, () => {
        finish(() => resolve(earned ? 'earned' : 'dismissed'));
      }),
      ad.addAdEventListener(ads.AdEventType.ERROR, (error: unknown) => {
        finish(() => reject(error));
      }),
    );
    ad.load();
  });
}
