import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

/** Connection state from TanStack's onlineManager (fed by NetInfo in api/queryClient.ts). */
export function useIsOnline(): boolean {
  return useSyncExternalStore(onlineManager.subscribe.bind(onlineManager), () => onlineManager.isOnline());
}

/** Non-hook read (error messages, event handlers). */
export function isOnline(): boolean {
  return onlineManager.isOnline();
}
