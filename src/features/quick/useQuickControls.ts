import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';

import {
  getGetQuickGameQueryKey,
  useEndQuickGame,
  useJoinQuickGame,
  useNextQuickQuestion,
  useRevealQuickQuestion,
  useStartQuickGame,
} from '@/api/generated/endpoints/quick/quick';
import type { QuickGameState } from '@/api/generated/model';
import { useAlertError } from '@/hooks/useAlertError';

import { applyQuickState } from './quick';

/**
 * Join (anyone) + start / reveal / next / end (admin = `state.canControl`). Every response is the fresh game state
 * → cache; on an error (e.g. someone else already moved on) the game is refetched and the error shown.
 */
export function useQuickControls(groupId: string, gameId: string) {
  const qc = useQueryClient();
  const alertError = useAlertError();

  const onSuccess = (state: QuickGameState) => applyQuickState(qc, state);
  const onError = (err: unknown) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    void qc.invalidateQueries({ queryKey: getGetQuickGameQueryKey(groupId, gameId) });
    alertError(err);
  };
  const options = { mutation: { onSuccess, onError } };

  const join = useJoinQuickGame(options);
  const start = useStartQuickGame({
    mutation: {
      onSuccess: (state) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSuccess(state);
      },
      onError,
    },
  });
  const reveal = useRevealQuickQuestion(options);
  const next = useNextQuickQuestion(options);
  const end = useEndQuickGame(options);
  const vars = { id: groupId, gameId };

  return {
    join: () => join.mutate(vars),
    start: () => start.mutate(vars),
    reveal: () => reveal.mutate(vars),
    next: () => next.mutate(vars),
    end: () => end.mutate(vars),
    joining: join.isPending,
    starting: start.isPending,
    revealing: reveal.isPending,
    advancing: next.isPending,
    ending: end.isPending,
  };
}

export type QuickControls = ReturnType<typeof useQuickControls>;
