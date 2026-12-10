import * as SecureStore from 'expo-secure-store';

/** Keys persisted in the OS keychain / keystore. */
export const storageKeys = {
  installId: 'spillit.installId',
  refreshToken: 'spillit.refreshToken',
  onboarded: 'spillit.onboarded',
  language: 'spillit.language',
  theme: 'spillit.theme',
  /** Home "add a profile photo" card dismissed. */
  avatarNudgeDismissed: 'spillit.avatarNudgeDismissed',
  /** Test builds: API server override. */
  apiUrl: 'spillit.apiUrl',
} as const;

type StorageKey = (typeof storageKeys)[keyof typeof storageKeys];

export async function readSecure(key: StorageKey): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch (err) {
    console.warn('[secure-store] read failed', key, err);
    return null;
  }
}

export async function writeSecure(key: StorageKey, value: string | null): Promise<void> {
  try {
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch (err) {
    console.warn('[secure-store] write failed', key, err);
  }
}
