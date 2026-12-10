import { router } from 'expo-router';

import { useListGroupYearRecaps } from '@/api/generated/endpoints/recaps/recaps';
import { useAppConfig } from '@/hooks/useAppConfig';

/** The newest year recap gets a prominent card for this many days after it was created (PLAN §3.16). */
export const YEAR_RECAP_FRESH_DAYS = 30;

/** `features.yearRecap` from GET /v1/config — the year in review is offered only when it's `true`. */
export function useYearRecapEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.yearRecap === true;
}

export function isYearRecapFresh(createdAt: string, now: number): boolean {
  const age = now - Date.parse(createdAt);
  // A little slack for a device clock that runs behind the server.
  return age >= -3_600_000 && age <= YEAR_RECAP_FRESH_DAYS * 86_400_000;
}

export function openYearRecap(groupId: string, recapId: string): void {
  router.push({ pathname: '/group/[id]/year-recap/[recapId]', params: { id: groupId, recapId } });
}

/** Year recaps of the group, newest first — no request while the flag is off (empty list). */
export function useGroupYearRecaps(groupId: string) {
  const enabled = useYearRecapEnabled();
  const query = useListGroupYearRecaps(groupId, { query: { enabled: enabled && groupId.length > 0 } });
  return { enabled, query, items: enabled ? (query.data?.items ?? []) : [] };
}
