import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { queryClient } from '@/api/queryClient';
import { getSocket, subscribeGroup, useRealtimeStore } from '@/api/socket';

import { startRealtime } from './connection';
import { attachRealtimeHandlers } from './handlers';

/** Root layout (outside QueryClientProvider, hence the singleton client): one socket while the session is ready. */
export function useRealtime(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const detach = attachRealtimeHandlers(getSocket(), queryClient);
    const stop = startRealtime();
    return () => {
      stop();
      detach();
    };
  }, [enabled]);
}

/** Live events for this group while the screen is focused (group room on the socket). */
export function useGroupLive(groupId: string | undefined): void {
  useFocusEffect(
    useCallback(() => {
      if (!groupId) return undefined;
      return subscribeGroup(groupId);
    }, [groupId]),
  );
}

export function useRealtimeConnected(): boolean {
  return useRealtimeStore((s) => s.connected);
}

/**
 * Fallback polling: only while the screen is focused AND the socket is down.
 * With a live socket, updates come from events (+ refetch on focus / foreground).
 */
export function useLivePollInterval(ms: number, enabled = true): number | false {
  const focused = useIsFocused();
  const connected = useRealtimeConnected();
  return focused && enabled && !connected ? ms : false;
}
