import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { ApiError } from '@/api/client';
import { getErrorCode, useErrorMessage } from '@/api/errors';
import { useUnlockGroupPack } from '@/api/generated/endpoints/packs/packs';
import type { PackCard } from '@/api/generated/model';
import { showToast } from '@/components/Toast';
import { applyCoinBalance, invalidateCoinViews } from '@/features/coins/coinsCache';
import { useFormatCoins } from '@/features/coins/format';

import { invalidatePackViews } from './invalidate';
import { isQuickPack } from './packVisuals';

/** Back to the group's Voting tab, where the new pack slot is READY. */
export function goToVoting(groupId: string): void {
  router.dismissTo({ pathname: '/group/[id]', params: { id: groupId, tab: 'voting' } });
}

/** Opens the coin shop (coins screen scrolled to the shop). */
export function openCoinShop(groupId?: string): void {
  router.push({ pathname: '/coins', params: { focus: 'shop', ...(groupId ? { groupId } : {}) } });
}

/**
 * Unlock a pack for the group with coins (or the free starter). One idempotency key per purchase attempt,
 * reused when the user retries after a network failure; a fresh one after success or a definite answer.
 */
export function usePackUnlock(groupId: string, groupName: string) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const format = useFormatCoins();
  const errorMessage = useErrorMessage();
  const attemptKey = useRef<string | null>(null);
  const mutation = useUnlockGroupPack();

  const insufficient = () =>
    Alert.alert(t('packs.notEnough.title'), t('packs.notEnough.body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('packs.notEnough.getCoins'), onPress: () => openCoinShop(groupId) },
    ]);

  const run = (pack: PackCard) => {
    attemptKey.current ??= Crypto.randomUUID();
    mutation.mutate(
      { id: groupId, slug: pack.slug, data: { idempotencyKey: attemptKey.current } },
      {
        onSuccess: (res) => {
          attemptKey.current = null;
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          applyCoinBalance(qc, res.balance);
          invalidateCoinViews(qc);
          invalidatePackViews(qc, groupId);
          // QUICK packs never get a daily slot: stay on the detail, which now offers "Start a quick game".
          if (isQuickPack(pack)) {
            showToast(t('quick.pack.unlocked', { name: pack.name }));
            return;
          }
          showToast(t('packs.unlocked', { name: pack.name }));
          goToVoting(groupId);
        },
        onError: (err) => {
          // A definite answer from the API ends this attempt; network errors keep the key for the retry.
          if (err instanceof ApiError) attemptKey.current = null;
          if (getErrorCode(err) === 'INSUFFICIENT_COINS') {
            insufficient();
            return;
          }
          const code = getErrorCode(err);
          if (code === 'PACK_ACTIVE' || code === 'PACK_ALREADY_OWNED') invalidatePackViews(qc, groupId);
          Alert.alert(t('errors.title'), errorMessage(err));
        },
      },
    );
  };

  /** Confirm first when coins are spent; the free starter just asks once too (it's once per group). */
  const unlock = (pack: PackCard, balance: number | undefined) => {
    if (pack.priceCoins > 0 && balance !== undefined && balance < pack.priceCoins) {
      insufficient();
      return;
    }
    const body =
      pack.priceCoins === 0
        ? isQuickPack(pack)
          ? t('quick.pack.confirmFreeBody', { group: groupName })
          : t('packs.confirm.freeBody', { group: groupName })
        : t('packs.confirm.body', {
            group: groupName,
            price: format(pack.priceCoins),
            balance: balance === undefined ? '…' : format(balance),
          });
    Alert.alert(t('packs.confirm.title', { name: pack.name }), body, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: pack.priceCoins === 0 ? t('packs.confirm.free') : t('packs.confirm.unlock'), onPress: () => run(pack) },
    ]);
  };

  return { unlock, isPending: mutation.isPending };
}
