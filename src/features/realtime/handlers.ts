/**
 * Socket events → TanStack Query cache (PLAN.md §3.1/5, §4.5 D).
 * - question:* / answer:new → slots (today) + that question; if I already voted, the question is
 *   refetched so the result bars move live.
 * - member:* → group detail + slots.
 * - message:* → patch the chat cache directly (no refetch).
 * - pack:unlocked → Packs tab + pack details + slots of that group; ends a "processing" store purchase.
 * - coins:updated (user room) → patch the getMyCoins balance, refetch the coin history.
 * - premium:updated → refetch coins summary, me and (group premium) the group.
 * - support:reply (user room) → refetch My tickets (badge) and that ticket's thread.
 * - awards:ready → refetch the group detail ("awards are in" card) and the group's awards list.
 * - coins:updated with reason PREDICTION → refetch cached questions (my prediction turned into a hit).
 * - quick:updated → refetch that quick game (lobby / question / results / summary) and the group's quick overview.
 * - photo:updated → refetch that photo challenge and the group's photo overview (Voting tab card, recent list).
 * - (re)joining a room after a disconnect → refetch everything of that group (events were missed).
 */
import type { QueryClient } from '@tanstack/react-query';

import { getGetWeeklyAwardQueryKey, getListWeeklyAwardsQueryKey } from '@/api/generated/endpoints/awards/awards';
import {
  getGetMyCoinsQueryKey,
  getGetMyReferralsQueryKey,
  getListMyCoinTransactionsQueryKey,
} from '@/api/generated/endpoints/coins/coins';
import { getGetGroupQueryKey } from '@/api/generated/endpoints/groups/groups';
import { getGetMeQueryKey } from '@/api/generated/endpoints/me/me';
import { getGetQuickGameQueryKey, getGetQuickOverviewQueryKey } from '@/api/generated/endpoints/quick/quick';
import {
  getGetGroupTodayQueryKey,
  getGetQuestionQueryKey,
} from '@/api/generated/endpoints/questions/questions';
import { getGetMyTicketQueryKey, getListMyTicketsQueryKey } from '@/api/generated/endpoints/support/support';
import type { Question, TodayResponse } from '@/api/generated/model';
import { type AppSocket, onGroupJoined } from '@/api/socket';
import {
  markMessageDeleted,
  mergeReactionTotals,
  receiveMessage,
  setMessageReactions,
} from '@/features/chat/chatCache';
import { applyCoinBalance } from '@/features/coins/coinsCache';
import { invalidateGroupViews, invalidateQuestionViews } from '@/features/group/invalidate';
import { invalidatePackViews } from '@/features/packs/invalidate';
import { invalidatePhoto } from '@/features/photo/photo';
import { clearPendingPurchase } from '@/features/purchases/usePurchases';
import { syncWidget } from '@/features/widget/sync';
import { useSessionStore } from '@/stores/session';

const myUserId = () => useSessionStore.getState().user?.id;

/** Message ids already counted in the slot's `messagesCount` (socket echo + send response race). */
const counted = new Set<string>();
const COUNTED_MAX = 500;

/** Bumps the 💬 counter on the group screen slot once per message id. */
export function countNewMessage(qc: QueryClient, groupId: string, questionId: string, messageId: string): void {
  if (counted.has(messageId)) return;
  counted.add(messageId);
  if (counted.size > COUNTED_MAX) counted.delete(counted.values().next().value as string);
  qc.setQueryData<TodayResponse>(getGetGroupTodayQueryKey(groupId), (old) =>
    old
      ? {
          ...old,
          slots: old.slots.map((s) =>
            s.question?.id === questionId
              ? { ...s, question: { ...s.question, messagesCount: s.question.messagesCount + 1 } }
              : s,
          ),
        }
      : old,
  );
}

/** Everything cached for one group: generated keys start with `/v1/groups/<id>` (chat keys too). */
function invalidateWholeGroup(qc: QueryClient, groupId: string): void {
  const prefix = `/v1/groups/${groupId}`;
  void qc.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && q.queryKey[0].startsWith(prefix),
  });
}

export function attachRealtimeHandlers(socket: AppSocket, qc: QueryClient): () => void {
  socket.on('question:waiting', (e) => {
    invalidateQuestionViews(qc, e.groupId);
    void syncWidget();
  });

  socket.on('question:revealed', (e) => {
    invalidateQuestionViews(qc, e.groupId);
    // Home-screen widget (PLAN §3.18): a new question of the day (throttled; no-op when the feature is off).
    void syncWidget();
    void qc.invalidateQueries({ queryKey: getGetQuestionQueryKey(e.groupId, e.questionId) });
  });

  socket.on('answer:new', (e) => {
    const key = getGetQuestionQueryKey(e.groupId, e.questionId);
    const current = qc.getQueryData<Question>(key);
    void qc.invalidateQueries({ queryKey: getGetGroupTodayQueryKey(e.groupId) });
    if (!current) return;
    if (current.myAnswer !== null || current.status === 'CLOSED') {
      // Results are visible → refetch them so the bars move.
      void qc.invalidateQueries({ queryKey: key });
      return;
    }
    // Not voted yet: only the counter changes (results stay hidden until my vote).
    qc.setQueryData<Question>(key, { ...current, answersCount: e.answersCount, eligibleCount: e.memberCount });
  });

  socket.on('member:joined', (e) => invalidateGroupViews(qc, e.groupId));
  socket.on('member:left', (e) => invalidateGroupViews(qc, e.groupId));
  // A pack was unlocked (coins, store purchase via webhook, promo): Packs tab + details, new READY slot, home.
  socket.on('pack:unlocked', (e) => {
    invalidatePackViews(qc, e.groupId);
    clearPendingPurchase({ groupId: e.groupId });
  });

  // My coin balance changed (answer reward, SSV video reward, IAP webhook, spend…): patch it, refetch the ledger.
  socket.on('coins:updated', (e) => {
    applyCoinBalance(qc, e.balance);
    void qc.invalidateQueries({ queryKey: getListMyCoinTransactionsQueryKey() });
    if (e.reason === 'REFERRAL') void qc.invalidateQueries({ queryKey: getGetMyReferralsQueryKey() });
    if (e.reason === 'REWARDED_AD') void qc.invalidateQueries({ queryKey: getGetMyCoinsQueryKey() });
    if (e.reason === 'IAP_PURCHASE') clearPendingPurchase();
    // A prediction of mine was scored as a hit (PLAN §3.9): refresh cached questions so the card flips to "hit".
    if (e.reason === 'PREDICTION') {
      void qc.invalidateQueries({
        predicate: (q) => typeof q.queryKey[0] === 'string' && /^\/v1\/groups\/[^/]+\/questions\/[^/]+$/.test(q.queryKey[0]),
      });
    }
  });

  // Weekly awards were just created (PLAN §3.10): the card on the Voting tab + the list in the Info tab.
  socket.on('awards:ready', (e) => {
    void qc.invalidateQueries({ queryKey: getGetGroupQueryKey(e.groupId) });
    void qc.invalidateQueries({ queryKey: getListWeeklyAwardsQueryKey(e.groupId) });
    void qc.invalidateQueries({ queryKey: getGetWeeklyAwardQueryKey(e.groupId, e.awardId) });
  });

  // Premium granted/revoked (IAP webhook, promo, refund): refresh coin summary, profile and the group.
  socket.on('premium:updated', (e) => {
    void qc.invalidateQueries({ queryKey: getGetMyCoinsQueryKey() });
    void qc.invalidateQueries({ queryKey: getGetMeQueryKey() });
    if (e.groupId) invalidateGroupViews(qc, e.groupId);
    if (e.isPremium) clearPendingPurchase();
  });

  // Support answered one of my tickets: list (unread badge) + the thread (marked read there if it's open).
  socket.on('support:reply', (e) => {
    void qc.invalidateQueries({ queryKey: getListMyTicketsQueryKey() });
    void qc.invalidateQueries({ queryKey: getGetMyTicketQueryKey(e.ticketId) });
  });

  // Quick game (PLAN §3.7): aggregates only → refetch the full state (current question, results, summary).
  socket.on('quick:updated', (e) => {
    void qc.invalidateQueries({ queryKey: getGetQuickGameQueryKey(e.groupId, e.gameId) });
    void qc.invalidateQueries({ queryKey: getGetQuickOverviewQueryKey(e.groupId) });
  });

  // Photo challenge (PLAN §3.13): a signal only (photos stay hidden until mine is in) → refetch it + the overview.
  socket.on('photo:updated', (e) => invalidatePhoto(qc, e.groupId, e.challengeId));

  socket.on('message:new', (e) => {
    receiveMessage(qc, e.groupId, e.questionId, e.message, myUserId());
    countNewMessage(qc, e.groupId, e.questionId, e.message.id);
  });

  socket.on('message:deleted', (e) => {
    markMessageDeleted(qc, e.groupId, e.questionId, e.messageId);
  });

  socket.on('message:reaction', (e) => {
    const byMe = e.userId === myUserId();
    setMessageReactions(qc, e.groupId, e.questionId, e.messageId, (prev) =>
      mergeReactionTotals(prev, e.reactions, { emoji: e.emoji, removed: e.removed, byMe }),
    );
  });

  const offJoined = onGroupJoined((groupId, rejoin) => {
    if (rejoin) invalidateWholeGroup(qc, groupId);
  });

  return () => {
    offJoined();
    socket.off('question:waiting');
    socket.off('question:revealed');
    socket.off('answer:new');
    socket.off('member:joined');
    socket.off('member:left');
    socket.off('pack:unlocked');
    socket.off('coins:updated');
    socket.off('awards:ready');
    socket.off('premium:updated');
    socket.off('support:reply');
    socket.off('quick:updated');
    socket.off('photo:updated');
    socket.off('message:new');
    socket.off('message:deleted');
    socket.off('message:reaction');
  };
}
