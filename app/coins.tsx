import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { BalanceHero } from '@/features/coins/BalanceHero';
import { CoinHistory } from '@/features/coins/CoinHistory';
import { invalidateCoinViews, useMyCoins } from '@/features/coins/coinsCache';
import { EarnCard } from '@/features/coins/EarnCard';
import { PromoCodeCard } from '@/features/coins/PromoCodeCard';
import { ReferralCard } from '@/features/coins/ReferralCard';
import { SpendCard } from '@/features/coins/SpendCard';
import { CoinShop } from '@/features/purchases/CoinShop';
import { PremiumCards } from '@/features/purchases/PremiumCards';
import { usePurchaseStore } from '@/features/purchases/usePurchases';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useTheme } from '@/theme';

/**
 * Coins (PLAN.md §4.8, §4.10, §7): balance, earn, rewarded video, spend, coin shop, promo code, invite friends,
 * premium, history. Params: `groupId` (opened from a group: premium group / promo pack / invite link for it),
 * `focus=shop` (scroll to the coin shop, e.g. after INSUFFICIENT_COINS).
 */
export default function CoinsScreen() {
  const { groupId, focus } = useLocalSearchParams<{ groupId?: string; focus?: string }>();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const { config, ...configQuery } = useAppConfig();
  const pending = usePurchaseStore((s) => s.pending);
  // While a store purchase is processing, poll the balance in case the socket event is missed.
  const coins = useMyCoins({ refetchInterval: pending ? 5_000 : false });
  useRefreshOnFocus(coins.refetch);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrolledToShop = useRef(false);

  if (!config) {
    return configQuery.isError ? (
      <ErrorView error={configQuery.error} onRetry={() => void configQuery.refetch()} />
    ) : (
      <LoadingView />
    );
  }

  return (
    <Screen edges={['bottom']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={coins.isRefetching}
            onRefresh={() => invalidateCoinViews(qc)}
            tintColor={colors.highlight}
            colors={[colors.primary]}
          />
        }
      >
        <BalanceHero balance={coins.data?.balance} isPremium={coins.data?.isPremium ?? false} />
        <EarnCard config={config} coins={coins.data} />
        <View
          onLayout={(e) => {
            if (focus !== 'shop' || scrolledToShop.current) return;
            scrolledToShop.current = true;
            const y = e.nativeEvent.layout.y;
            setTimeout(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }), 250);
          }}
        >
          <CoinShop store={config.store} enabled={config.features.iap !== false} />
        </View>
        <SpendCard config={config} />
        {config.features.promoCodes !== false ? <PromoCodeCard groupId={groupId} /> : null}
        {config.features.referrals !== false ? (
          <ReferralCard groupId={groupId} rewardPerFriend={config.rewards.referral} />
        ) : null}
        <PremiumCards config={config} isPremium={coins.data?.isPremium ?? false} groupId={groupId} />
        <CoinHistory />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 18,
  },
});
