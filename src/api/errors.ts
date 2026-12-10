import { onlineManager } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { ApiError } from './client';

/** Error codes returned by the backend in `{ statusCode, code, message }`. */
export const apiErrorCodes = [
  'UNAUTHORIZED',
  'INVALID_REFRESH_TOKEN',
  'NOT_FOUND',
  'NOT_A_MEMBER',
  'ADMIN_ONLY',
  'GROUP_FULL',
  'ALREADY_MEMBER',
  'REQUEST_PENDING',
  'INVALID_INVITE',
  'INVALID_TIMEZONE',
  'DAILY_TIME_COOLDOWN',
  'ADULT_NOT_ALLOWED',
  'QUESTION_NOT_OPEN',
  'QUESTION_CLOSED',
  'ALREADY_ANSWERED',
  'INVALID_CHOICE',
  'INVALID_FILE',
  'STORAGE_DISABLED',
  'RATE_LIMITED',
  'ALREADY_NUDGED',
  'NOTHING_TO_NUDGE',
  'CHAT_LOCKED',
  'MESSAGE_EMPTY',
  'INVALID_GIF',
  'NOT_YOURS',
  'INVALID_REPORT_TARGET',
  'INSUFFICIENT_COINS',
  'GROUP_INACTIVE',
  'PACK_NOT_AVAILABLE',
  'PACK_ACTIVE',
  'PACK_ALREADY_CLAIMED',
  'PACK_AGE_LOCKED',
  'PACK_NEEDS_MEMBERS',
  'TEXT_NOT_ALLOWED',
  'STREAK_NOT_SAVABLE',
  'PROMO_INVALID',
  'PROMO_USED',
  'PROMO_NEEDS_GROUP',
  'AD_LIMIT_REACHED',
  'FEATURE_DISABLED',
  'USER_BANNED',
  'INVALID_STATE',
  'PACK_ALREADY_OWNED',
  'QUICK_GAME_ACTIVE',
  'QUICK_NOT_PLAYABLE',
  'QUICK_NOT_ENOUGH_PLAYERS',
  'QUICK_QUESTION_OPEN',
  'CANNOT_KICK_SELF',
  'QUICK_HOT_SEAT_UNAVAILABLE',
  'QUICK_GUESTS_OFF',
  'QUICK_GAME_FULL',
  'NICKNAME_TAKEN',
  'PHOTO_CLOSED',
  'PHOTO_SUBMIT_FIRST',
  'PHOTO_OWN_VOTE',
  'AI_LIMIT_REACHED',
  'AI_GENERATION_FAILED',
  'AI_GENERATION_REJECTED',
  'AI_DRAFT_EXPIRED',
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];

function isKnownCode(code: unknown): code is ApiErrorCode {
  return typeof code === 'string' && (apiErrorCodes as readonly string[]).includes(code);
}

/** Backend error code of a failed request, if any. */
export function getErrorCode(error: unknown): ApiErrorCode | null {
  if (!(error instanceof ApiError)) return null;
  const body = error.body as { code?: unknown } | undefined;
  if (isKnownCode(body?.code)) return body.code;
  return error.status === 429 ? 'RATE_LIMITED' : null;
}

/** The request never got an HTTP answer (offline, server unreachable, timeout) — `null` = unknown, treated as network. */
export function isNetworkError(error: unknown): boolean {
  return !(error instanceof ApiError);
}

/** Maps any error to a translated, user-facing message (never raw text; offline → "you're offline"). */
export function useErrorMessage(): (error: unknown) => string {
  const { t } = useTranslation();
  return (error) => {
    const code = getErrorCode(error);
    if (code) return t(`errors.${code}`);
    if (error instanceof ApiError) return t('errors.generic');
    return onlineManager.isOnline() ? t('errors.network') : t('offline.message');
  };
}
