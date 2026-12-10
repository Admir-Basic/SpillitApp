/**
 * Builds the document stored for the widgets (see store.ts) from the API response.
 * Labels are resolved here with the app's i18n, so the headless Android task and the Swift widget draw
 * finished strings. No hooks — this also runs in the headless widget task.
 */
import i18n from '@/i18n';
import { hueFromKey, useThemePreferenceStore } from '@/theme';

import type { WidgetGroup, WidgetResponse } from './api';
import { type StoredWidget, type StoredWidgetGroup, WIDGET_MAX_GROUPS } from './store';

const STATE_ORDER = { NEW: 0, ANSWERED: 1, NONE: 2 } as const;

/** Deep link handled by expo-router (`scheme: 'spillit'` → `app/group/[id]/index.tsx`). */
export function groupDeepLink(groupId: string): string {
  return `spillit://group/${encodeURIComponent(groupId)}`;
}

function labels(): StoredWidget['labels'] {
  return {
    appName: i18n.t('common.appName'),
    title: i18n.t('widget.title'),
    openTitle: i18n.t('widget.openTitle'),
    openBody: i18n.t('widget.openBody'),
  };
}

function toStoredGroup(group: WidgetGroup): StoredWidgetGroup {
  const name = group.name.trim();
  const stateLabel = i18n.t(`widget.state.${group.state}`);
  return {
    id: group.id,
    name,
    initial: ([...name][0] ?? '?').toUpperCase(),
    hue: hueFromKey(group.id),
    state: group.state,
    questionId: group.questionId,
    questionText: group.questionText,
    stateLabel,
    // NEW without a text = not revealed yet (the reveal happens in the app).
    text: group.questionText ?? (group.state === 'NEW' ? i18n.t('widget.waiting') : stateLabel),
    streak: group.streak,
    streakLabel: group.streak > 0 ? i18n.t('widget.streak', { count: group.streak }) : '',
    closesAt: group.closesAt,
    url: groupDeepLink(group.id),
  };
}

/** Nothing to show: logged out, feature off, account deleted or never synced → "Open Spillit" prompt. */
export function emptyWidgetStore(enabled: boolean): StoredWidget {
  return {
    version: 1,
    enabled,
    generatedAt: null,
    syncedAt: new Date().toISOString(),
    locale: i18n.language,
    theme: useThemePreferenceStore.getState().preference,
    labels: labels(),
    groups: [],
  };
}

/** Groups that wait for my answer come first; only what the widgets can draw is stored. */
export function buildWidgetStore(response: WidgetResponse, theme = useThemePreferenceStore.getState().preference): StoredWidget {
  const groups = response.groups
    .map((group, index) => ({ group, index }))
    .sort((a, b) => STATE_ORDER[a.group.state] - STATE_ORDER[b.group.state] || a.index - b.index)
    .slice(0, WIDGET_MAX_GROUPS)
    .map(({ group }) => toStoredGroup(group));
  return {
    ...emptyWidgetStore(true),
    generatedAt: response.generatedAt,
    theme,
    groups,
  };
}
