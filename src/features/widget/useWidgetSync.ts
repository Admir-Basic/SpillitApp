import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { useAppConfig } from '@/hooks/useAppConfig';
import { useSessionStore } from '@/stores/session';
import { useThemePreferenceStore } from '@/theme';

import { clearWidget, restyleWidget, setWidgetsEnabled, syncWidget } from './sync';

/** `features.widgets` from GET /v1/config (PLAN.md §3.18) — off unless the backend says `true`. */
export function useWidgetsEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.widgets === true;
}

/** Pushes that mean "the question of the day changed": new question / reminder / nudge, custom or bonus question. */
const QUESTION_PUSH_TYPES = new Set(['question', 'questions']);

/**
 * Keeps the home-screen widgets in step with the app (mounted once, in the root layout):
 * - session ready, new account, language change → sync;
 * - app back in the foreground → sync;
 * - a question push arrives while the app is alive → sync;
 * - theme change → redraw with the stored data;
 * - `features.widgets` is (or turns) off → the stored data is cleared and the widgets show the "Open Spillit" prompt.
 * Answering a question and the socket's `question:*` events call `syncWidget()` directly.
 */
export function useWidgetSync(sessionReady: boolean): void {
  const { config } = useAppConfig();
  const flag = config ? config.features.widgets === true : null;
  const userId = useSessionStore((s) => s.user?.id ?? null);
  const theme = useThemePreferenceStore((s) => s.preference);
  const { i18n } = useTranslation();
  const language = i18n.language;
  const active = sessionReady && flag === true && userId !== null;

  // The flag is known and off → forget what the widgets show (no-op if they were never used).
  useEffect(() => {
    if (flag !== false) return;
    setWidgetsEnabled(false);
    void clearWidget();
  }, [flag]);

  useEffect(() => {
    if (!active) return;
    setWidgetsEnabled(true);
    void syncWidget({ force: true });

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncWidget();
    });
    const push = Notifications.addNotificationReceivedListener((notification) => {
      const type = (notification.request.content.data as Record<string, unknown> | undefined)?.type;
      if (typeof type === 'string' && QUESTION_PUSH_TYPES.has(type)) void syncWidget({ force: true });
    });
    return () => {
      appState.remove();
      push.remove();
    };
    // userId / language: another account or another language → different data from the backend.
  }, [active, userId, language]);

  useEffect(() => {
    if (active) void restyleWidget();
  }, [active, theme]);
}

/** Mount inside the QueryClientProvider (root layout); renders nothing. */
export function WidgetSync(): null {
  const ready = useSessionStore((s) => s.status === 'ready');
  useWidgetSync(ready);
  return null;
}
