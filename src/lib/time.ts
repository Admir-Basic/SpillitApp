import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Current time that re-renders the component every `intervalMs`. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Whole hours and minutes until `iso` (never negative). */
export function timeUntil(iso: string | null | undefined, now = Date.now()): { hours: number; minutes: number } {
  const ms = Math.max(0, (iso ? Date.parse(iso) : now) - now);
  return { hours: Math.floor(ms / HOUR_MS), minutes: Math.ceil((ms % HOUR_MS) / MINUTE_MS) % 60 };
}

/** "just now" / "12 min ago" / "3 h ago" / "2 days ago". */
export function useRelativeTime(): (iso: string, now?: number) => string {
  const { t } = useTranslation();
  return (iso, now = Date.now()) => {
    const diff = Math.max(0, now - Date.parse(iso));
    if (diff < MINUTE_MS) return t('time.justNow');
    if (diff < HOUR_MS) return t('time.minutesAgo', { count: Math.floor(diff / MINUTE_MS) });
    if (diff < DAY_MS) return t('time.hoursAgo', { count: Math.floor(diff / HOUR_MS) });
    return t('time.daysAgo', { count: Math.floor(diff / DAY_MS) });
  };
}

/** Parses "YYYY-MM-DD" as a UTC midnight date (calendar math only, no timezone shifts). */
export function parseYmd(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

export function addDays(ymd: string, days: number): string {
  const d = parseYmd(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Localized "Mon, 30 Nov" for a calendar date. */
export function formatDay(ymd: string, locale: string, opts: Intl.DateTimeFormatOptions = {}): string {
  try {
    return parseYmd(ymd).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
      ...opts,
    });
  } catch {
    return ymd;
  }
}

/** "HH:mm" ↔ Date (local wall clock, for the time picker). */
export function hhmmToDate(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h ?? 20, m ?? 0, 0, 0);
  return d;
}

export function dateToHhmm(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
