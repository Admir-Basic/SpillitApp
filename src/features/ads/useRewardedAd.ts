import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { ApiError } from '@/api/client';
import { useErrorMessage } from '@/api/errors';
import { claimRewardedAd } from '@/api/generated/endpoints/coins/coins';
import { showToast } from '@/components/Toast';
import { applyCoinBalance, invalidateCoinViews } from '@/features/coins/coinsCache';
import { useSessionStore } from '@/stores/session';

import { AdsUnavailableError, rewardedAdsConfigured, showRewardedAd } from './rewardedAd';

export type RewardedAdState = 'idle' | 'loading' | 'crediting';

/** SSV can take a few seconds; if the socket event doesn't come, refetch the balance after this. */
const SSV_FALLBACK_REFETCH_MS = 8_000;

/**
 * "Watch a video" (+coins). After EARNED_REWARD: test builds (`adDevClaim`) claim through the API with a fresh
 * nonce; real builds wait for AdMob SSV → backend → `coins:updated` (handled in realtime/handlers.ts).
 */
export function useRewardedAd(opts: { devClaim: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const errorMessage = useErrorMessage();
  const [state, setState] = useState<RewardedAdState>('idle');

  const watch = async () => {
    const userId = useSessionStore.getState().user?.id;
    if (!userId || state !== 'idle') return;
    setState('loading');
    try {
      const result = await showRewardedAd(userId);
      if (result !== 'earned') {
        showToast(t('ads.dismissed'));
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (opts.devClaim) {
        setState('crediting');
        const res = await claimRewardedAd({ nonce: Crypto.randomUUID() });
        applyCoinBalance(qc, res.balance);
        invalidateCoinViews(qc);
        showToast(t('ads.rewarded', { count: res.delta }));
      } else {
        showToast(t('ads.rewardOnTheWay'));
        setTimeout(() => invalidateCoinViews(qc), SSV_FALLBACK_REFETCH_MS);
      }
    } catch (err) {
      if (err instanceof ApiError) Alert.alert(t('errors.title'), errorMessage(err));
      else if (err instanceof AdsUnavailableError) Alert.alert(t('ads.unavailableTitle'), t('ads.unavailableBody'));
      else {
        console.warn('[ads] rewarded ad failed', err);
        Alert.alert(t('ads.unavailableTitle'), t('ads.failedBody'));
      }
    } finally {
      setState('idle');
    }
  };

  return { watch, state, available: rewardedAdsConfigured };
}
