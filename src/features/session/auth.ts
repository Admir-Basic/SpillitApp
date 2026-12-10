/**
 * Anonymous session (PLAN.md §4.1).
 * - installId (uuid v4) and refresh token persist in SecureStore; the access token stays in memory.
 * - Refresh is SINGLE-FLIGHT: the backend treats reuse of a rotated refresh token as theft and
 *   revokes every token of the user, so two concurrent refreshes must never happen.
 * - If refresh is rejected, fall back to POST /auth/anonymous with the same installId
 *   (the backend returns the same account for the same install).
 */
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { getCalendars } from 'expo-localization';
import { Platform } from 'react-native';

import { ApiError, configureAuth } from '@/api/client';
import { authAnonymous, authRefresh } from '@/api/generated/endpoints/auth/auth';
import { getGetMeQueryKey } from '@/api/generated/endpoints/me/me';
import type { AuthSession, Locale } from '@/api/generated/model';
import { queryClient } from '@/api/queryClient';
import { env, setApiUrlOverride } from '@/config/env';
import i18n, { supportedLanguages } from '@/i18n';
import { readSecure, storageKeys, writeSecure } from '@/lib/secureStorage';
import { useSessionStore } from '@/stores/session';
import { loadThemePreference } from '@/theme/preference';

let installIdCache: string | null = null;
let refreshTokenCache: string | null = null;
let inflight: Promise<boolean> | null = null;

export function appVersion(): string | undefined {
  return Constants.expoConfig?.version ?? undefined;
}

export function deviceTimezone(): string {
  return getCalendars()[0]?.timeZone ?? 'UTC';
}

function isSupportedLanguage(code: string): boolean {
  return (supportedLanguages as string[]).includes(code);
}

export function currentLocale(): Locale {
  const lang = i18n.language;
  return lang === 'bs' ? 'bs' : 'en';
}

async function getInstallId(): Promise<string> {
  if (installIdCache) return installIdCache;
  let id = await readSecure(storageKeys.installId);
  if (!id) {
    id = Crypto.randomUUID();
    await writeSecure(storageKeys.installId, id);
  }
  installIdCache = id;
  return id;
}

async function applySession(session: AuthSession): Promise<void> {
  refreshTokenCache = session.refreshToken;
  await writeSecure(storageKeys.refreshToken, session.refreshToken);
  const store = useSessionStore.getState();
  store.setAccessToken(session.accessToken, Date.parse(session.accessTokenExpiresAt));
  store.setUser(session.user);
  queryClient.setQueryData(getGetMeQueryKey(), session.user);
}

async function signInAnonymously(): Promise<void> {
  const session = await authAnonymous({
    installId: await getInstallId(),
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    locale: currentLocale(),
    timezone: deviceTimezone(),
    appVersion: appVersion(),
  });
  await applySession(session);
}

function isRejected(err: unknown): boolean {
  return err instanceof ApiError && err.status >= 400 && err.status < 500;
}

async function doRefresh(): Promise<boolean> {
  const refreshToken = refreshTokenCache ?? (await readSecure(storageKeys.refreshToken));
  if (refreshToken) {
    try {
      await applySession(await authRefresh({ refreshToken }));
      return true;
    } catch (err) {
      // Network / 5xx: keep the token, the caller can retry later. 4xx: token is dead.
      if (!isRejected(err)) throw err;
      refreshTokenCache = null;
      await writeSecure(storageKeys.refreshToken, null);
    }
  }
  await signInAnonymously();
  return true;
}

/** Single-flight refresh (falls back to anonymous sign-in). */
export function refreshSession(): Promise<boolean> {
  inflight ??= doRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}

configureAuth({ refresh: refreshSession });

/** Called once on launch, while the splash screen is still up. */
export async function bootstrapSession(): Promise<void> {
  const store = useSessionStore.getState();
  store.setStatus('loading');
  try {
    await loadThemePreference();
    const savedLanguage = await readSecure(storageKeys.language);
    // A saved language that is no longer offered (e.g. "de") is ignored → device language / English.
    if (savedLanguage && savedLanguage !== i18n.language && isSupportedLanguage(savedLanguage)) {
      await i18n.changeLanguage(savedLanguage);
    }
    store.setOnboarded((await readSecure(storageKeys.onboarded)) === '1');
    if (!env.isProduction) setApiUrlOverride(await readSecure(storageKeys.apiUrl));
    await refreshSession();
    store.setStatus('ready');
  } catch (err) {
    console.warn('[session] bootstrap failed', err);
    store.setStatus('error');
  }
}

/**
 * Test builds: switch the API server (the PC's LAN IP changes between networks). `null` = back to the built-in address.
 * The socket keeps its old address until the app restarts.
 */
export async function saveApiUrl(url: string | null): Promise<void> {
  if (env.isProduction) return;
  const clean = url?.trim() || null;
  if (clean && !/^https?:\/\/[^\s/]+(:\d+)?\/?$/.test(clean)) throw new Error('invalid url');
  await writeSecure(storageKeys.apiUrl, clean);
  setApiUrlOverride(clean);
}

/**
 * After `DELETE /v1/me`: forget everything that belonged to the deleted account and start over as a NEW anonymous
 * user. The installId is wiped too — a fresh install id guarantees `POST /auth/anonymous` creates a new account
 * (the backend would also do that for a deleted user's device, but nothing of the old identity should survive).
 * Query cache dropped, age gate shown again; theme, language and the test-build server address are device settings and stay.
 * The caller navigates to Home first. Network failure → session `error` screen (Retry = bootstrap).
 */
export async function startOverAfterAccountDeletion(): Promise<void> {
  const store = useSessionStore.getState();
  refreshTokenCache = null;
  installIdCache = null;
  await writeSecure(storageKeys.refreshToken, null);
  await writeSecure(storageKeys.installId, null);
  await writeSecure(storageKeys.onboarded, null);
  store.setAccessToken(null);
  store.setOnboarded(false);
  // Nothing of the old account may be shown again: drop cached queries now (screens that are still mounted are
  // reset + refetched below, with the new account's token).
  await queryClient.cancelQueries();
  queryClient.removeQueries({ type: 'inactive' });
  try {
    // No refresh token → anonymous sign-in with the new installId; the new user id makes the socket reconnect.
    await refreshSession();
    await queryClient.resetQueries();
  } catch (err) {
    console.warn('[session] new account after deletion failed', err);
    store.setUser(null);
    store.setStatus('error');
  }
}

export async function completeOnboarding(): Promise<void> {
  await writeSecure(storageKeys.onboarded, '1');
  useSessionStore.getState().setOnboarded(true);
}

export async function saveLanguage(language: Locale): Promise<void> {
  await i18n.changeLanguage(language);
  await writeSecure(storageKeys.language, language);
}
