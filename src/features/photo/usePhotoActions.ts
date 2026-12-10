import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

import { useDeleteMyPhoto, useVotePhoto } from '@/api/generated/endpoints/photo/photo';
import type { PhotoChallenge } from '@/api/generated/model';
import { showToast } from '@/components/Toast';
import { useAlertError } from '@/hooks/useAlertError';

import { AFTER_SHEET_MS, applyPhotoChallenge, invalidatePhoto, photoErrorCode } from './photo';

type Options = {
  /** An action failed (e.g. `PHOTO_CLOSED` right at closing time): close whatever modal is open — a toast can't be seen over one. */
  onClosedLate?: () => void;
};

export type PhotoActions = {
  vote: (submissionId: string) => void;
  /** Submission id whose vote is on its way (spinner on that button). */
  votingId: string | null;
  remove: () => void;
  removing: boolean;
};

/** Vote for a photo (one vote, changeable while open) and delete my own photo — PLAN §3.13. */
export function usePhotoActions(challenge: PhotoChallenge | undefined, { onClosedLate }: Options = {}): PhotoActions {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const alertError = useAlertError();

  const onError = (err: unknown) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    onClosedLate?.();
    if (photoErrorCode(err) === 'PHOTO_CLOSED') {
      showToast(t('photo.toast.closed'));
    } else {
      // Anything else (own photo, not sent yet, photo removed meanwhile…): explain once the viewer is gone.
      setTimeout(() => alertError(err), AFTER_SHEET_MS);
    }
    if (challenge) invalidatePhoto(queryClient, challenge.groupId, challenge.id);
  };

  const voteMutation = useVotePhoto({
    mutation: {
      onSuccess: (updated) => applyPhotoChallenge(queryClient, updated),
      onError,
    },
  });

  const removeMutation = useDeleteMyPhoto({
    mutation: {
      onSuccess: (updated) => {
        applyPhotoChallenge(queryClient, updated);
        showToast(t('photo.toast.removed'));
      },
      onError,
    },
  });

  return {
    vote: (submissionId) => {
      if (!challenge || voteMutation.isPending || challenge.myVote === submissionId) return;
      // Same feedback as picking an answer in the question flow.
      void Haptics.selectionAsync();
      voteMutation.mutate({ id: challenge.groupId, challengeId: challenge.id, data: { submissionId } });
    },
    votingId: voteMutation.isPending ? (voteMutation.variables?.data.submissionId ?? null) : null,
    remove: () => {
      if (!challenge || removeMutation.isPending) return;
      removeMutation.mutate({ id: challenge.groupId, challengeId: challenge.id });
    },
    removing: removeMutation.isPending,
  };
}
