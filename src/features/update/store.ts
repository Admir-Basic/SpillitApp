/**
 * Installed version + links into the App Store / Google Play (force update, subscription management).
 * The Android package comes from the running app (expo-application), never hard-coded.
 */
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

import { env } from '@/config/env';

/** Version name of the installed binary ("1.0.0"); falls back to the JS config in Expo Go / dev. */
export function installedVersion(): string | null {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null;
}

function androidPackage(): string | null {
  return Application.applicationId ?? Constants.expoConfig?.android?.package ?? null;
}

async function openFirst(urls: string[]): Promise<boolean> {
  for (const url of urls) {
    try {
      await Linking.openURL(url);
      return true;
    } catch {
      // try the next one (e.g. no Play Store app → web page)
    }
  }
  return false;
}

/** Whether this platform has a store page to send the user to (iOS needs EXPO_PUBLIC_IOS_APP_STORE_URL). */
export function hasStorePage(): boolean {
  return Platform.OS === 'ios' ? !!env.iosAppStoreUrl : !!androidPackage();
}

/** Opens the app's store page (Android: Play Store app, web fallback). */
export function openStorePage(): Promise<boolean> {
  if (Platform.OS === 'ios') return openFirst(env.iosAppStoreUrl ? [env.iosAppStoreUrl] : []);
  const pkg = androidPackage();
  if (!pkg) return Promise.resolve(false);
  return openFirst([`market://details?id=${pkg}`, `https://play.google.com/store/apps/details?id=${pkg}`]);
}

/** Opens the store's subscription management (cancel an active premium subscription). */
export function openSubscriptionManagement(): Promise<boolean> {
  if (Platform.OS === 'ios') return openFirst(['https://apps.apple.com/account/subscriptions']);
  const pkg = androidPackage();
  const web = 'https://play.google.com/store/account/subscriptions';
  return openFirst(pkg ? [`${web}?package=${pkg}`, web] : [web]);
}
