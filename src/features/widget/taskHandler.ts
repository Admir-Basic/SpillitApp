/**
 * Headless task of react-native-android-widget (registered in /index.ts). Android runs it — without any UI, possibly
 * in a freshly started process — when a widget is added, resized, or on its periodic update
 * (`updatePeriodMillis` = 30 min in app.config.ts).
 *
 * 1. Draw immediately from the shared store (last known data, or the "Open Spillit" prompt).
 * 2. On add / periodic update, if the app enabled the feature at its last sync: fetch fresh data with the stored
 *    session and draw again. Any failure (offline, expired / revoked token, server down) keeps what step 1 drew.
 *
 * The task has ~30 s before Android stops it, so the request is aborted earlier.
 */
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { env, setApiUrlOverride } from '@/config/env';
import { refreshSession } from '@/features/session/auth';
import i18n, { supportedLanguages } from '@/i18n';
import { readSecure, storageKeys } from '@/lib/secureStorage';
import { useSessionStore } from '@/stores/session';

import { emptyWidgetStore } from './payload';
import { readWidgetStore, type StoredWidget } from './store';
import { refreshWidgetData } from './sync';
import { renderSpillitWidget } from './WidgetViews';

const FETCH_TIMEOUT_MS = 20_000;
/** Each placed widget gets its own task — don't fetch again right after another one (or the app) did. */
const FRESH_MS = 60_000;

/**
 * The app may not be running: nothing of `bootstrapSession` happened in this JS runtime. Restore the two things a
 * request depends on — the test-build server address and the app language (Accept-Language + labels) — and get an
 * access token through the app's single-flight refresh (never a second, parallel refresh).
 */
async function prepareSession(stored: StoredWidget): Promise<void> {
  const session = useSessionStore.getState();
  if (session.status !== 'ready') {
    if (!env.isProduction) setApiUrlOverride(await readSecure(storageKeys.apiUrl));
    if (stored.locale !== i18n.language && (supportedLanguages as string[]).includes(stored.locale)) {
      await i18n.changeLanguage(stored.locale);
    }
  }
  if (useSessionStore.getState().accessToken) return;
  // No saved session (never signed in / account just deleted) → don't let the refresh fall back to a new anonymous
  // sign-in from the background; the app does that itself on its next launch.
  if (!(await readSecure(storageKeys.refreshToken))) throw new Error('no session');
  await refreshSession();
}

async function fetchFresh(stored: StoredWidget): Promise<StoredWidget | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    await prepareSession(stored);
    const appRunning = useSessionStore.getState().status === 'ready';
    // App not bootstrapped in this runtime → its theme preference isn't loaded; keep the stored one.
    return await refreshWidgetData({ signal: controller.signal, theme: appRunning ? undefined : stored.theme });
  } catch (err) {
    // Expired / revoked session, offline, timeout… → the last known data stays on the widget.
    console.warn('[widget] background refresh failed', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  // Taps are handled natively (OPEN_URI / OPEN_APP); nothing to clean up when a widget is removed.
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;

  const stored = await readWidgetStore();
  renderWidget(renderSpillitWidget(widgetInfo.widgetName, stored ?? emptyWidgetStore(false)));

  if (widgetAction === 'WIDGET_RESIZED') return;
  // Only after the app itself synced with `features.widgets` on — the task never creates a session on its own.
  if (!stored?.enabled) return;
  if (Date.now() - Date.parse(stored.syncedAt) < FRESH_MS) return;

  // `refreshWidgetData` stores the result and asks every placed widget to redraw; this one is drawn explicitly too.
  const fresh = await fetchFresh(stored);
  if (fresh) renderWidget(renderSpillitWidget(widgetInfo.widgetName, fresh));
}
