/**
 * Widget sync (PLAN.md §3.18): fetch `GET /v1/me/widget` → write the shared store → ask the widgets to redraw.
 * Plain functions (no hooks) so they can be called from mutations, socket / push handlers and the headless
 * Android widget task. Everything is a no-op until `features.widgets === true` (set by `useWidgetSync`).
 */
import { ExtensionStorage } from '@bacons/apple-targets';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { type ThemePreference, useThemePreferenceStore } from '@/theme';

import { fetchWidget } from './api';
import { buildWidgetStore, emptyWidgetStore } from './payload';
import { readWidgetStore, type StoredWidget, WIDGET_NAMES, writeWidgetStore } from './store';
import { renderSpillitWidget } from './WidgetViews';

/** Several triggers often fire together (foreground + socket + push) — one request is enough. */
const MIN_INTERVAL_MS = 5_000;

let enabled = false;
let inflight: Promise<StoredWidget | null> | null = null;
let lastSyncAt = 0;

/** `features.widgets === true` from GET /v1/config, kept here for callers outside React. */
export function setWidgetsEnabled(value: boolean): void {
  enabled = value;
}

/** Redraws every placed widget from `data` (Android) / reloads the WidgetKit timelines (iOS). */
export async function redrawWidgets(data: StoredWidget): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Promise.all(
        WIDGET_NAMES.map((widgetName) =>
          requestWidgetUpdate({ widgetName, renderWidget: () => renderSpillitWidget(widgetName, data) }),
        ),
      );
    } else if (Platform.OS === 'ios') {
      ExtensionStorage.reloadWidget();
    }
  } catch (err) {
    console.warn('[widget] redraw failed', err);
  }
}

async function save(data: StoredWidget): Promise<StoredWidget> {
  await writeWidgetStore(data);
  await redrawWidgets(data);
  return data;
}

/**
 * Fetch + store + redraw, single-flight. Throws when the request fails (the stored data is left as it is).
 * `theme`: the headless widget task passes the stored theme — the app's theme preference is not loaded there.
 */
export function refreshWidgetData(
  options: { signal?: AbortSignal; theme?: ThemePreference } = {},
): Promise<StoredWidget | null> {
  inflight ??= (async () => {
    const response = await fetchWidget(options.signal);
    lastSyncAt = Date.now();
    return save(buildWidgetStore(response, options.theme));
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/**
 * App-side trigger: after login / foreground, after answering, on a "new question" push or socket event.
 * Never throws; on failure the widgets keep the last known data.
 */
export async function syncWidget(options: { force?: boolean } = {}): Promise<void> {
  if (!enabled) return;
  if (!options.force && Date.now() - lastSyncAt < MIN_INTERVAL_MS) return;
  try {
    await refreshWidgetData();
  } catch (err) {
    console.warn('[widget] sync failed', err);
  }
}

/**
 * Forget everything the widgets show (logout, account deletion, feature flag turned off) → "Open Spillit" prompt.
 * `keepEnabled`: the feature stays on (a new session follows and will sync again).
 */
export async function clearWidget(options: { keepEnabled?: boolean } = {}): Promise<void> {
  lastSyncAt = 0;
  const current = await readWidgetStore();
  // Never synced and nothing to switch off → don't create the file (and don't touch the widgets).
  if (!current && !enabled) return;
  await save(emptyWidgetStore(options.keepEnabled === true && enabled));
}

/** Theme changed in Settings: same data, new colors — no request. */
export async function restyleWidget(): Promise<void> {
  if (!enabled) return;
  const current = await readWidgetStore();
  const theme = useThemePreferenceStore.getState().preference;
  if (!current || current.theme === theme) return;
  await save({ ...current, theme });
}
