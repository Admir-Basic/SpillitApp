/**
 * Socket lifecycle: one connection while a session exists and the app is in the foreground.
 *
 * Auth: the access token is read from the session store at every (re)connect (see api/socket.ts).
 * The server drops sockets with a bad/expired token ("io server disconnect", which socket.io does
 * NOT retry on its own) → refresh the session (single-flight) if the token is (nearly) expired or
 * this keeps happening, then reconnect with backoff. A new access token while we're offline also
 * triggers a reconnect. Network drops are retried by socket.io itself.
 */
import { AppState, type AppStateStatus } from 'react-native';

import { getSocket, onGroupJoined } from '@/api/socket';
import { refreshSession } from '@/features/session/auth';
import { useSessionStore } from '@/stores/session';

const MAX_AUTH_RETRIES = 5;
/** A connection that survives this long counts as authenticated. */
const HEALTHY_AFTER_MS = 5_000;
const EXPIRY_MARGIN_MS = 60_000;

let started = false;
let authFailures = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let healthyTimer: ReturnType<typeof setTimeout> | null = null;

function clearTimers(): void {
  if (retryTimer) clearTimeout(retryTimer);
  if (healthyTimer) clearTimeout(healthyTimer);
  retryTimer = null;
  healthyTimer = null;
}

function canConnect(): boolean {
  const { status, accessToken } = useSessionStore.getState();
  return started && status === 'ready' && !!accessToken && AppState.currentState === 'active';
}

function connect(): void {
  const socket = getSocket();
  // `active` = connected or socket.io is already (re)connecting by itself.
  if (canConnect() && !socket.active) socket.connect();
}

function scheduleAuthRetry(): void {
  authFailures += 1;
  if (authFailures > MAX_AUTH_RETRIES || retryTimer) return; // give up until the token changes / foreground
  const delay = Math.min(30_000, 1_000 * 2 ** (authFailures - 1));
  retryTimer = setTimeout(() => {
    retryTimer = null;
    const { accessTokenExpiresAt } = useSessionStore.getState();
    const expiring = accessTokenExpiresAt === null || accessTokenExpiresAt - Date.now() < EXPIRY_MARGIN_MS;
    const refresh = expiring || authFailures >= 2 ? refreshSession().catch(() => false) : Promise.resolve(true);
    void refresh.then(connect);
  }, delay);
}

/** Starts the realtime connection; returns the stop function. Called once from the root layout. */
export function startRealtime(): () => void {
  const socket = getSocket();
  started = true;
  authFailures = 0;

  const onConnect = () => {
    if (healthyTimer) clearTimeout(healthyTimer);
    healthyTimer = setTimeout(() => {
      healthyTimer = null;
      if (socket.connected) authFailures = 0;
    }, HEALTHY_AFTER_MS);
  };
  const onDisconnect = (reason: string) => {
    if (healthyTimer) clearTimeout(healthyTimer);
    healthyTimer = null;
    if (reason === 'io server disconnect' && canConnect()) scheduleAuthRetry();
  };
  socket.on('connect', onConnect);
  socket.on('disconnect', onDisconnect);
  // A successful group:subscribe ack proves the token was accepted.
  const offJoined = onGroupJoined(() => {
    authFailures = 0;
  });

  const appSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') {
      authFailures = 0;
      connect();
    } else if (state === 'background') {
      clearTimers();
      socket.disconnect();
    }
  });

  const offSession = useSessionStore.subscribe((s, prev) => {
    if (prev.user && s.user && prev.user.id !== s.user.id) {
      // Different account → the rooms of the old one must go.
      socket.disconnect();
      authFailures = 0;
      connect();
      return;
    }
    if (s.accessToken && s.accessToken !== prev.accessToken && !socket.connected) {
      authFailures = 0;
      connect();
    }
  });

  connect();

  return () => {
    started = false;
    clearTimers();
    socket.off('connect', onConnect);
    socket.off('disconnect', onDisconnect);
    offJoined();
    appSub.remove();
    offSession();
    socket.disconnect();
  };
}
