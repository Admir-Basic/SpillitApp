/**
 * Socket.IO client (PLAN.md §9.4) — one shared connection while a session exists.
 * Event contract: src/api/generated/socket-events.ts (copied from the backend by `pnpm api:generate`).
 *
 * This module only owns the socket and the group-room subscriptions; the connection lifecycle
 * (auth retries, foreground/background) lives in features/realtime/connection.ts and the
 * event → TanStack Query cache wiring in features/realtime/handlers.ts.
 */
import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';

import { env } from '@/config/env';
import { useSessionStore } from '@/stores/session';

import type { ClientToServerEvents, ServerToClientEvents } from './generated/socket-events';

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

type RealtimeState = {
  /** Socket connected (and authenticated, as far as we know). Polling falls back on while false. */
  connected: boolean;
};

export const useRealtimeStore = create<RealtimeState>()(() => ({ connected: false }));

let socket: AppSocket | null = null;

/** Lazily created Socket.IO connection (not connected until `.connect()`). */
export function getSocket(): AppSocket {
  if (socket) return socket;
  const s: AppSocket = io(env.wsUrl, {
    autoConnect: false,
    transports: ['websocket'],
    reconnectionDelayMax: 10_000,
    // Called on every (re)connect attempt, so it always sends the current access token.
    auth: (cb) => cb({ token: useSessionStore.getState().accessToken }),
  });
  s.on('connect', () => {
    useRealtimeStore.setState({ connected: true });
    joined.clear();
    for (const groupId of refs.keys()) join(groupId);
  });
  s.on('disconnect', () => {
    useRealtimeStore.setState({ connected: false });
    joined.clear();
  });
  socket = s;
  return s;
}

// ───────────── Group rooms (ref-counted: group screen + question screen may overlap) ─────────────

/** groupId → number of screens that want live updates for it. */
const refs = new Map<string, number>();
/** Groups whose room this connection actually joined (ack true). */
const joined = new Set<string>();
const leaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
/** Grace period so a screen → screen transition in the same group doesn't leave + re-join. */
const LEAVE_DELAY_MS = 1500;

/** Groups joined at least once since launch (a later join may have missed events). */
const everJoined = new Set<string>();

type JoinListener = (groupId: string, rejoin: boolean) => void;
const joinListeners = new Set<JoinListener>();

/** Called whenever a group room is joined; `rejoin` = joined before, so events may have been missed. */
export function onGroupJoined(listener: JoinListener): () => void {
  joinListeners.add(listener);
  return () => {
    joinListeners.delete(listener);
  };
}

function join(groupId: string): void {
  const s = getSocket();
  if (!s.connected) return;
  s.emit('group:subscribe', groupId, (ok) => {
    if (!ok || !refs.has(groupId)) return;
    joined.add(groupId);
    const rejoin = everJoined.has(groupId);
    everJoined.add(groupId);
    joinListeners.forEach((fn) => fn(groupId, rejoin));
  });
}

/** Subscribes to live events of a group. Returns the unsubscribe function. */
export function subscribeGroup(groupId: string): () => void {
  const pending = leaveTimers.get(groupId);
  if (pending) {
    clearTimeout(pending);
    leaveTimers.delete(groupId);
  }
  const count = refs.get(groupId) ?? 0;
  refs.set(groupId, count + 1);
  if (count === 0 && !joined.has(groupId)) join(groupId);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (refs.get(groupId) ?? 1) - 1;
    if (left > 0) {
      refs.set(groupId, left);
      return;
    }
    refs.set(groupId, 0);
    leaveTimers.set(
      groupId,
      setTimeout(() => {
        leaveTimers.delete(groupId);
        if ((refs.get(groupId) ?? 0) > 0) return;
        refs.delete(groupId);
        if (joined.delete(groupId) && socket?.connected) socket.emit('group:unsubscribe', groupId);
      }, LEAVE_DELAY_MS),
    );
  };
}

/** Groups currently joined on this connection. */
export function joinedGroups(): string[] {
  return [...joined];
}
