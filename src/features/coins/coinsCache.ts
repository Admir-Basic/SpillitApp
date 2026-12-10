/**
 * Coin balance + history in the TanStack cache. The balance shown everywhere comes from `GET /v1/me/coins`
 * (getMyCoins); `coins:updated` patches it directly and refetches the history.
 */
import { type QueryClient, useInfiniteQuery } from '@tanstack/react-query';

import {
  getGetMyCoinsQueryKey,
  getGetMyReferralsQueryKey,
  getListMyCoinTransactionsQueryKey,
  listMyCoinTransactions,
  useGetMyCoins,
} from '@/api/generated/endpoints/coins/coins';
import type { CoinsSummary, CoinTransactionsResponse } from '@/api/generated/model';

const HISTORY_PAGE = 30;

export function coinHistoryQueryKey() {
  return [...getListMyCoinTransactionsQueryKey(), 'infinite'] as const;
}

/** My balance / premium / rewarded-video allowance. */
export function useMyCoins(opts: { refetchInterval?: number | false } = {}) {
  return useGetMyCoins({ query: { staleTime: 30_000, refetchInterval: opts.refetchInterval } });
}

/** Coin history, newest first; `before` = id of the oldest loaded row. */
export function useCoinHistory(enabled = true) {
  return useInfiniteQuery({
    queryKey: coinHistoryQueryKey(),
    queryFn: ({ pageParam, signal }) =>
      listMyCoinTransactions({ limit: HISTORY_PAGE, ...(pageParam ? { before: pageParam } : {}) }, { signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: CoinTransactionsResponse) => last.nextCursor ?? undefined,
    enabled,
  });
}

/** Sets the cached balance (socket event / API response) without a refetch. */
export function applyCoinBalance(qc: QueryClient, balance: number): void {
  qc.setQueryData<CoinsSummary>(getGetMyCoinsQueryKey(), (old) => (old ? { ...old, balance } : old));
}

/** Everything that depends on the coin ledger (balance, history, referral progress). */
export function invalidateCoinViews(qc: QueryClient): void {
  void qc.invalidateQueries({ queryKey: getGetMyCoinsQueryKey() });
  void qc.invalidateQueries({ queryKey: getListMyCoinTransactionsQueryKey() });
  void qc.invalidateQueries({ queryKey: getGetMyReferralsQueryKey() });
}
