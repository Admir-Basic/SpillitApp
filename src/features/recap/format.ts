import type { TFunction } from 'i18next';

import type { RecapMember } from '@/api/generated/model';
import { addDays, formatDay, parseYmd } from '@/lib/time';

/** A recap is "new" (card on the Voting tab) for this many days after its period ended. */
export const RECAP_FRESH_DAYS = 7;

/** "1 Nov – 30 Nov 2026". `periodEnd` from the API is exclusive. */
export function formatPeriod(periodStart: string, periodEnd: string, locale: string): string {
  const last = addDays(periodEnd, -1);
  const start = formatDay(periodStart, locale, { weekday: undefined });
  const end = formatDay(last, locale, { weekday: undefined, year: 'numeric' });
  return `${start} – ${end}`;
}

export function isRecapFresh(periodEnd: string, now: number): boolean {
  // Measured from the last included day (periodEnd is exclusive): a recap generated today — e.g. from the
  // dashboard, whose period includes today — is fresh right away, not "in the future".
  const age = now - parseYmd(addDays(periodEnd, -1)).getTime();
  return age >= 0 && age <= (RECAP_FRESH_DAYS + 1) * 86_400_000;
}

/** Nickname, or "Former member" for someone who left / deleted their account. */
export function memberName(m: RecapMember, t: TFunction): string {
  return m.nickname ?? t('recap.formerMember');
}

/** 42 → "42 s", 150 → "3 min", 7200 → "2 h". */
export function formatDuration(seconds: number, t: TFunction): string {
  if (seconds < 60) return t('recap.duration.seconds', { count: seconds });
  if (seconds < 3600) return t('recap.duration.minutes', { count: Math.round(seconds / 60) });
  return t('recap.duration.hours', { count: Math.round(seconds / 3600) });
}
