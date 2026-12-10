import type { QueryClient } from '@tanstack/react-query';

import { getGetGroupQueryKey, getListMyGroupsQueryKey } from '@/api/generated/endpoints/groups/groups';
import { getGetGroupHistoryQueryKey, getGetGroupTodayQueryKey } from '@/api/generated/endpoints/questions/questions';

/** After a reveal / vote: slots, history (all ranges — prefix match) and the home list change. */
export function invalidateQuestionViews(queryClient: QueryClient, groupId: string): void {
  void queryClient.invalidateQueries({ queryKey: getGetGroupTodayQueryKey(groupId) });
  void queryClient.invalidateQueries({ queryKey: getGetGroupHistoryQueryKey(groupId) });
  void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
}

/** After a group / membership change: detail, slots (activity can flip) and the home list. */
export function invalidateGroupViews(queryClient: QueryClient, groupId: string): void {
  void queryClient.invalidateQueries({ queryKey: getGetGroupQueryKey(groupId) });
  void queryClient.invalidateQueries({ queryKey: getGetGroupTodayQueryKey(groupId) });
  void queryClient.invalidateQueries({ queryKey: getListMyGroupsQueryKey() });
}
