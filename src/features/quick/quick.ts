import type { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { ApiError } from '@/api/client';
import { getGetQuickGameQueryKey, getGetQuickOverviewQueryKey } from '@/api/generated/endpoints/quick/quick';
import type { QuickGameState } from '@/api/generated/model';
import { useAppConfig } from '@/hooks/useAppConfig';

/** `features.quickGame` from GET /v1/config — everything quick-game related is hidden when it's `false`. */
export function useQuickEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.quickGame !== false;
}

/** `features.hotSeat` — the "Hot seat" mode of the quick game (PLAN §3.8) is offered only when the flag is on. */
export function useHotSeatEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.hotSeat === true;
}

/** `features.quickGuests` — guests joining a quick game in the browser (PLAN §3.12). */
export function useQuickGuestsEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.quickGuests === true;
}

/** Slug of the free party pack that makes the hot seat playable right away. */
export const HOT_SEAT_PACK_SLUG = 'quick-hot-seat';

export function isHotSeatGame(state: Pick<QuickGameState, 'mode'>): boolean {
  return state.mode === 'HOT_SEAT';
}

/** Raw backend `code` of a failed request — for codes this screen reacts to itself (the message still comes from i18n). */
export function rawErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const code = (error.body as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : null;
}

/** Setup screen (admin picks a pack + length). */
export function openQuickSetup(groupId: string): void {
  router.push({ pathname: '/group/[id]/quick', params: { id: groupId } });
}

/** Game screen (lobby → questions → summary). */
export function openQuickGame(groupId: string, gameId: string): void {
  router.push({ pathname: '/group/[id]/quick/[gameId]', params: { id: groupId, gameId } });
}

/** A fresh game state from a mutation → its cache entry + the group's overview (Voting tab card, setup). */
export function applyQuickState(qc: QueryClient, state: QuickGameState): void {
  qc.setQueryData(getGetQuickGameQueryKey(state.groupId, state.id), state);
  void qc.invalidateQueries({ queryKey: getGetQuickOverviewQueryKey(state.groupId) });
}

export function isQuickActive(state: Pick<QuickGameState, 'status'>): boolean {
  return state.status === 'LOBBY' || state.status === 'PLAYING';
}
