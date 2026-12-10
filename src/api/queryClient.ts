import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { ApiError } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        // Don't retry client errors (4xx); retry network/5xx twice.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: {
      // Fail fast offline (friendly "no connection" error) instead of a paused mutation with an endless spinner;
      // coin / pack mutations keep their idempotency key for the retry.
      networkMode: 'always',
    },
  },
});

// "Window focus" on mobile = app comes back to the foreground → active queries refetch.
// Live updates come over Socket.IO (features/realtime); this stays as the fallback.
focusManager.setEventListener((handleFocus) => {
  if (Platform.OS === 'web') return undefined;
  const sub = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
  return () => sub.remove();
});

// Online state = NetInfo: while there's no connection queries pause (cached data stays on screen) and
// resume / refetch on reconnect. Only `isConnected` counts — `isInternetReachable` pings Google, which can be
// wrong on a LAN-only test setup. The offline banner reads the same state (features/offline).
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => {
    setOnline(state.isConnected !== false);
  }),
);
