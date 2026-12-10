import { Appearance } from 'react-native';
import { create } from 'zustand';

import { readSecure, storageKeys, writeSecure } from '@/lib/secureStorage';

/** Settings → Theme (PLAN.md §4.11). Dark ("night party") is the brand default. */
export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark';

type State = { preference: ThemePreference };

export const useThemePreferenceStore = create<State>()(() => ({ preference: DEFAULT_THEME_PREFERENCE }));

function isPreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/**
 * Native side follows the choice too: system dialogs, the date picker, iOS alerts and the
 * Android system bars (AppCompat night mode / overrideUserInterfaceStyle).
 */
function applyNative(preference: ThemePreference): void {
  try {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  } catch (err) {
    console.warn('[theme] setColorScheme failed', err);
  }
}

/** Called once on launch while the splash screen is still up. */
export async function loadThemePreference(): Promise<void> {
  const saved = await readSecure(storageKeys.theme);
  const preference = isPreference(saved) ? saved : DEFAULT_THEME_PREFERENCE;
  useThemePreferenceStore.setState({ preference });
  applyNative(preference);
}

export async function saveThemePreference(preference: ThemePreference): Promise<void> {
  useThemePreferenceStore.setState({ preference });
  applyNative(preference);
  await writeSecure(storageKeys.theme, preference);
}
