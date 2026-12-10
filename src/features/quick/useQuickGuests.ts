import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getGetQuickGameQueryKey, useRemoveQuickGuest, useSetQuickGuests } from '@/api/generated/endpoints/quick/quick';
import type { MemberLite, QuickGameState } from '@/api/generated/model';
import { showToast } from '@/components/Toast';
import { confirmAction, useAlertError } from '@/hooks/useAlertError';

import { applyQuickState, rawErrorCode } from './quick';

/**
 * Host controls for guests (PLAN §3.12): open / close the web join link and remove a guest. Every response is the
 * fresh game state → cache. `QUICK_GUESTS_OFF` (18+ pack) is kept as `unavailable` so the card can explain it inline.
 */
export function useQuickGuests(game: Pick<QuickGameState, 'id' | 'groupId'>) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const alertError = useAlertError();
  const [unavailable, setUnavailable] = useState(false);
  const vars = { id: game.groupId, gameId: game.id };
  const refetch = () => void qc.invalidateQueries({ queryKey: getGetQuickGameQueryKey(game.groupId, game.id) });

  const toggle = useSetQuickGuests({
    mutation: {
      onSuccess: (state) => {
        void Haptics.selectionAsync();
        setUnavailable(false);
        applyQuickState(qc, state);
      },
      onError: (err) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        refetch();
        if (rawErrorCode(err) === 'QUICK_GUESTS_OFF') setUnavailable(true);
        else alertError(err);
      },
    },
  });

  const remove = useRemoveQuickGuest({
    mutation: {
      onSuccess: (state) => applyQuickState(qc, state),
      onError: (err) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        refetch();
        alertError(err);
      },
    },
  });

  return {
    setEnabled: (enabled: boolean) => toggle.mutate({ ...vars, data: { enabled } }),
    toggling: toggle.isPending,
    /** The value the switch should show while the request is in flight. */
    pendingValue: toggle.isPending ? toggle.variables?.data.enabled : undefined,
    unavailable,
    /** Confirm → remove the guest from the game. */
    confirmRemove: (guest: MemberLite) =>
      confirmAction({
        title: t('quick.guests.removeTitle', { name: guest.nickname }),
        message: t('quick.guests.removeBody'),
        confirmLabel: t('quick.guests.removeConfirm'),
        cancelLabel: t('common.cancel'),
        destructive: true,
        onConfirm: () =>
          remove.mutate(
            { ...vars, userId: guest.userId },
            { onSuccess: () => showToast(t('quick.guests.removed', { name: guest.nickname })) },
          ),
      }),
    removing: remove.isPending,
  };
}

export type QuickGuestControls = ReturnType<typeof useQuickGuests>;
