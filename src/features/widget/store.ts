/**
 * Shared widget store (PLAN.md §3.18): ONE JSON document, written by the app and read by the widgets.
 * - Android: `widget.json` in the app's document directory — read by the headless widget task (same JS bundle).
 * - iOS: the same JSON string under `WIDGET_STORAGE_KEY` in the App Group's UserDefaults, read by the WidgetKit
 *   extension (`targets/widget/`). The file is written on iOS too, so JS can read the last payload back.
 *
 * Nothing secret goes in here (no tokens, no other members' data, no results) — only what the widget draws,
 * with every label already translated (the Swift side has no i18n).
 */
import { ExtensionStorage } from '@bacons/apple-targets';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Hue, ThemePreference } from '@/theme';

import type { WidgetQuestionState } from './api';

/** Keep in sync with `app.config.ts` (ios.entitlements) and `targets/widget/expo-target.config.js`. */
export const WIDGET_APP_GROUP = 'group.app.spillit.mobile';
/** Keep in sync with `targets/widget/widgets.swift`. */
export const WIDGET_STORAGE_KEY = 'spillit.widget';
/** Widget names: Android provider classes (`app.config.ts` → react-native-android-widget) and iOS widget kinds. */
export const WIDGET_SMALL = 'SpillitQuestion';
export const WIDGET_MEDIUM = 'SpillitGroups';
export const WIDGET_NAMES = [WIDGET_SMALL, WIDGET_MEDIUM] as const;
export const WIDGET_MAX_GROUPS = 3;

export type StoredWidgetGroup = {
  id: string;
  name: string;
  /** First letter for the colored tile. */
  initial: string;
  /** Stable group hue, computed in the app like on the Home card (`hueFromKey(id)`) — groups have no color of their own. */
  hue: Hue;
  state: WidgetQuestionState;
  questionId: string | null;
  /** Null when there is no question, or it is not revealed yet (state `NEW`) → the widgets show `text`. */
  questionText: string | null;
  /** Translated state: "New question" / "Answered" / "No question right now". */
  stateLabel: string;
  /** The line to draw: the question text, or "A new question is waiting" (NEW, not revealed), or `stateLabel`. */
  text: string;
  streak: number;
  /** Translated, for screen readers: "5-day streak" ('' when the streak is 0). */
  streakLabel: string;
  closesAt: string | null;
  /** Deep link opened on tap: `spillit://group/<id>`. */
  url: string;
};

export type StoredWidget = {
  version: 1;
  /** `features.widgets === true` at the last sync. `false` → widgets show the "Open Spillit" prompt, nothing is fetched. */
  enabled: boolean;
  /** `generatedAt` of the API response the groups came from (null = never fetched / cleared). */
  generatedAt: string | null;
  /** When the app (or the widget task) last wrote this document. */
  syncedAt: string;
  locale: string;
  theme: ThemePreference;
  labels: {
    appName: string;
    /** Header of the small widget. */
    title: string;
    /** Empty / logged-out prompt. */
    openTitle: string;
    openBody: string;
  };
  groups: StoredWidgetGroup[];
};

function file(): File {
  return new File(Paths.document, 'widget.json');
}

function isStoredWidget(value: unknown): value is StoredWidget {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<StoredWidget>;
  return v.version === 1 && Array.isArray(v.groups) && !!v.labels && typeof v.enabled === 'boolean';
}

export async function readWidgetStore(): Promise<StoredWidget | null> {
  try {
    const f = file();
    if (!f.exists) return null;
    const parsed: unknown = JSON.parse(await f.text());
    return isStoredWidget(parsed) ? parsed : null;
  } catch (err) {
    console.warn('[widget] read failed', err);
    return null;
  }
}

export async function writeWidgetStore(data: StoredWidget): Promise<void> {
  const json = JSON.stringify(data);
  try {
    const f = file();
    if (!f.exists) f.create({ intermediates: true });
    await f.write(json);
  } catch (err) {
    console.warn('[widget] write failed', err);
  }
  if (Platform.OS === 'ios') {
    try {
      new ExtensionStorage(WIDGET_APP_GROUP).set(WIDGET_STORAGE_KEY, json);
    } catch (err) {
      console.warn('[widget] app group write failed', err);
    }
  }
}
