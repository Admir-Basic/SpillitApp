import type { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { ApiError } from '@/api/client';
import { getGetPhotoChallengeQueryKey, getGetPhotoOverviewQueryKey } from '@/api/generated/endpoints/photo/photo';
import type { MemberLite, PhotoChallenge, PhotoSubmission } from '@/api/generated/model';
import { queryClient } from '@/api/queryClient';
import { useAppConfig } from '@/hooks/useAppConfig';

/**
 * `features.photoChallenge` from GET /v1/config (PLAN §3.13). Everything photo-challenge related is hidden unless the
 * flag is on — the API answers 400 `FEATURE_DISABLED` otherwise, so an unknown flag (config still loading) hides it too.
 */
export function usePhotoEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.photoChallenge === true;
}

/** Let a sheet's / viewer's slide-out finish before the next modal, picker or alert opens (iOS can't stack modals). */
export const AFTER_SHEET_MS = 420;

/** Challenge screen (open: send + vote, closed: results). */
export function openPhotoChallenge(groupId: string, challengeId: string): void {
  router.push({ pathname: '/group/[id]/photo/[challengeId]', params: { id: groupId, challengeId } });
}

/** A fresh challenge from a mutation → its cache entry + the group's overview (Voting tab card, recent list). */
export function applyPhotoChallenge(qc: QueryClient, challenge: PhotoChallenge): void {
  qc.setQueryData(getGetPhotoChallengeQueryKey(challenge.groupId, challenge.id), challenge);
  void qc.invalidateQueries({ queryKey: getGetPhotoOverviewQueryKey(challenge.groupId) });
}

/** `photo:updated` / a late action: refetch that challenge and the overview. */
export function invalidatePhoto(qc: QueryClient, groupId: string, challengeId?: string): void {
  void qc.invalidateQueries({ queryKey: getGetPhotoOverviewQueryKey(groupId) });
  if (challengeId) void qc.invalidateQueries({ queryKey: getGetPhotoChallengeQueryKey(groupId, challengeId) });
}

/** Pull-to-refresh on the Voting tab (the card owns its query). */
export function refreshPhotoOverview(groupId: string): void {
  void queryClient.invalidateQueries({ queryKey: getGetPhotoOverviewQueryKey(groupId) });
}

/** Raw backend `code` of a failed request (the photo codes are handled here, independent of the shared error list). */
export function photoErrorCode(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  const code = (error.body as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? code : null;
}

/** The challenge still takes photos / votes: OPEN and its closing time has not passed (the worker closes it a bit later). */
export function isPhotoOpen(challenge: Pick<PhotoChallenge, 'status' | 'closesAt'>, now: number): boolean {
  return challenge.status === 'OPEN' && Date.parse(challenge.closesAt) > now;
}

/** Closed challenge: most votes first; the winner always leads (ties are broken by the backend). */
export function rankSubmissions(submissions: PhotoSubmission[]): PhotoSubmission[] {
  return submissions
    .map((s, index) => ({ s, index }))
    .sort((a, b) => Number(b.s.isWinner) - Number(a.s.isWinner) || (b.s.votes ?? 0) - (a.s.votes ?? 0) || a.index - b.index)
    .map((x) => x.s);
}

/** Open challenge: my photo first, the rest in the order the backend sent them. */
export function mineFirst(submissions: PhotoSubmission[]): PhotoSubmission[] {
  return [...submissions.filter((s) => s.isMine), ...submissions.filter((s) => !s.isMine)];
}

/** Members who already sent a photo = group members that are not in `notSubmitted`. */
export function submittedMembers(members: MemberLite[], notSubmitted: MemberLite[]): MemberLite[] {
  const waiting = new Set(notSubmitted.map((m) => m.userId));
  return members.filter((m) => !waiting.has(m.userId));
}

const MIN_ASPECT = 0.7;
const MAX_ASPECT = 1.5;

/** Width / height for a grid tile, clamped so a panorama or a very tall screenshot doesn't break the grid. */
export function tileAspect(photo: { width: number; height: number }): number {
  if (photo.width <= 0 || photo.height <= 0) return 1;
  return Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, photo.width / photo.height));
}

/** Two masonry columns: each photo goes to the currently shorter column (heights in "column widths"). */
export function splitColumns<T extends { width: number; height: number }>(photos: T[]): [T[], T[]] {
  const left: T[] = [];
  const right: T[] = [];
  let leftHeight = 0;
  let rightHeight = 0;
  for (const photo of photos) {
    const height = 1 / tileAspect(photo);
    if (leftHeight <= rightHeight) {
      left.push(photo);
      leftHeight += height;
    } else {
      right.push(photo);
      rightHeight += height;
    }
  }
  return [left, right];
}
