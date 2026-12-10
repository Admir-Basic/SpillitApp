import type { QueryClient } from '@tanstack/react-query';

import { getListGroupPacksQueryKey } from '@/api/generated/endpoints/packs/packs';
import { getGetQuickOverviewQueryKey } from '@/api/generated/endpoints/quick/quick';
import { invalidateQuestionViews } from '@/features/group/invalidate';

/**
 * After a pack unlock (mine or `pack:unlocked`): the Packs tab, every pack detail of the group
 * (`/v1/groups/<id>/packs/<slug>`), the slots (new READY slot), history, the home list and the quick game
 * overview (a QUICK pack becomes playable, a used-up daily pack becomes a replay).
 */
export function invalidatePackViews(qc: QueryClient, groupId: string): void {
  const [listKey] = getListGroupPacksQueryKey(groupId);
  void qc.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && q.queryKey[0].startsWith(listKey),
  });
  invalidateQuestionViews(qc, groupId);
  void qc.invalidateQueries({ queryKey: getGetQuickOverviewQueryKey(groupId) });
}
