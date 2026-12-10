/**
 * Chat messages of one question live in a TanStack infinite query:
 * pages[0] = newest page, every page's items are oldest → newest (as the API returns them),
 * the next page param is the id of the oldest loaded message (`before`).
 * Socket events and optimistic sends patch this cache directly — no full refetch.
 */
import { type InfiniteData, type QueryClient, useInfiniteQuery } from '@tanstack/react-query';

import { getListMessagesQueryKey, listMessages } from '@/api/generated/endpoints/chat/chat';
import type { ChatMessage, ReactionSummary } from '@/api/generated/model';

/** A message in the cache; `pending` = optimistic, not confirmed by the server yet. */
export type ChatItem = ChatMessage & { pending?: boolean };
export type ChatPage = { items: ChatItem[]; hasMore: boolean };
export type ChatData = InfiniteData<ChatPage, string | undefined>;

export const CHAT_PAGE_SIZE = 30;
export const PENDING_PREFIX = 'local-';

export function chatQueryKey(groupId: string, questionId: string) {
  return [...getListMessagesQueryKey(groupId, questionId), 'infinite'] as const;
}

export function useChatMessages(groupId: string, questionId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: chatQueryKey(groupId, questionId),
    queryFn: ({ pageParam, signal }): Promise<ChatPage> =>
      listMessages(groupId, questionId, { before: pageParam, limit: CHAT_PAGE_SIZE }, { signal }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.items.find((m) => !m.pending)?.id : undefined),
    enabled,
  });
}

/** Oldest → newest across all loaded pages. */
export function flattenChat(data: { pages: ChatPage[] } | undefined): ChatItem[] {
  if (!data) return [];
  const out: ChatItem[] = [];
  for (let i = data.pages.length - 1; i >= 0; i -= 1) out.push(...data.pages[i].items);
  return out;
}

function update(qc: QueryClient, groupId: string, questionId: string, fn: (data: ChatData) => ChatData): void {
  qc.setQueryData<ChatData>(chatQueryKey(groupId, questionId), (old) => (old ? fn(old) : old));
}

function mapItems(data: ChatData, fn: (item: ChatItem) => ChatItem | null): ChatData {
  return {
    ...data,
    pages: data.pages.map((p) => ({
      ...p,
      items: p.items.flatMap((it) => {
        const next = fn(it);
        return next ? [next] : [];
      }),
    })),
  };
}

function has(data: ChatData, id: string): boolean {
  return data.pages.some((p) => p.items.some((m) => m.id === id));
}

function appendNewest(data: ChatData, item: ChatItem): ChatData {
  const [first, ...rest] = data.pages;
  if (!first) return { ...data, pages: [{ items: [item], hasMore: false }], pageParams: [undefined] };
  return { ...data, pages: [{ ...first, items: [...first.items, item] }, ...rest] };
}

/** Adds an optimistic message (shown immediately, flagged `pending`). */
export function addPendingMessage(qc: QueryClient, groupId: string, questionId: string, item: ChatItem): void {
  update(qc, groupId, questionId, (data) => appendNewest(data, { ...item, pending: true }));
}

export function removeMessage(qc: QueryClient, groupId: string, questionId: string, id: string): void {
  update(qc, groupId, questionId, (data) => mapItems(data, (it) => (it.id === id ? null : it)));
}

/** The send request finished: swap the optimistic message for the real one (unless the socket echo already did). */
export function resolvePendingMessage(
  qc: QueryClient,
  groupId: string,
  questionId: string,
  tempId: string,
  message: ChatMessage,
): void {
  update(qc, groupId, questionId, (data) => {
    if (has(data, message.id)) return mapItems(data, (it) => (it.id === tempId ? null : it));
    if (has(data, tempId)) return mapItems(data, (it) => (it.id === tempId ? message : it));
    return appendNewest(data, message);
  });
}

/**
 * `message:new` from the socket. Dedupes by id; an echo of my own message replaces the oldest
 * matching optimistic message instead of showing up twice.
 */
export function receiveMessage(
  qc: QueryClient,
  groupId: string,
  questionId: string,
  message: ChatMessage,
  myUserId: string | undefined,
): void {
  update(qc, groupId, questionId, (data) => {
    if (has(data, message.id)) return data;
    if (myUserId && message.author?.userId === myUserId) {
      const pending = flattenChat(data).find(
        (m) => m.pending && (m.text ?? null) === (message.text ?? null) && (m.gif?.url ?? null) === (message.gif?.url ?? null),
      );
      if (pending) return mapItems(data, (it) => (it.id === pending.id ? message : it));
    }
    return appendNewest(data, message);
  });
}

export function markMessageDeleted(qc: QueryClient, groupId: string, questionId: string, id: string): void {
  update(qc, groupId, questionId, (data) =>
    mapItems(data, (it) => {
      if (it.id === id) return { ...it, deleted: true, text: null, gif: null, reactions: [] };
      if (it.replyTo?.id === id) return { ...it, replyTo: { ...it.replyTo, text: null, hasGif: false } };
      return it;
    }),
  );
}

export function setMessageReactions(
  qc: QueryClient,
  groupId: string,
  questionId: string,
  id: string,
  reactions: ReactionSummary[] | ((prev: ReactionSummary[]) => ReactionSummary[]),
): void {
  update(qc, groupId, questionId, (data) =>
    mapItems(data, (it) =>
      it.id === id ? { ...it, reactions: typeof reactions === 'function' ? reactions(it.reactions) : reactions } : it,
    ),
  );
}

/** Optimistic toggle of my reaction. */
export function toggleMine(prev: ReactionSummary[], emoji: string): ReactionSummary[] {
  const existing = prev.find((r) => r.emoji === emoji);
  if (!existing) return [...prev, { emoji, count: 1, mine: true }];
  return prev
    .map((r) => (r.emoji === emoji ? { ...r, count: r.count + (r.mine ? -1 : 1), mine: !r.mine } : r))
    .filter((r) => r.count > 0);
}

/** Totals from a `message:reaction` event, keeping my own flags (they're per-viewer). */
export function mergeReactionTotals(
  prev: ReactionSummary[],
  totals: { emoji: string; count: number }[],
  change: { emoji: string; removed: boolean; byMe: boolean },
): ReactionSummary[] {
  return totals
    .filter((t) => t.count > 0)
    .map((t) => ({
      emoji: t.emoji,
      count: t.count,
      mine: change.byMe && t.emoji === change.emoji ? !change.removed : (prev.find((r) => r.emoji === t.emoji)?.mine ?? false),
    }));
}
