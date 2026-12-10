import { Coins } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { CoinReason } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import { EmptyView, InlineError, LoadingView } from '@/components/StateView';
import { useRelativeTime } from '@/lib/time';
import { useTheme } from '@/theme';

import { useCoinHistory } from './coinsCache';
import { useFormatCoins } from './format';

/** i18n label per ledger reason (unknown future reasons fall back to a generic label). */
function useReasonLabel(): (reason: CoinReason) => string {
  const { t } = useTranslation();
  const labels: Record<CoinReason, string> = {
    FIRST_ANSWER_OF_DAY: t('coins.reasons.FIRST_ANSWER_OF_DAY'),
    ANSWER: t('coins.reasons.ANSWER'),
    REWARDED_AD: t('coins.reasons.REWARDED_AD'),
    REFERRAL: t('coins.reasons.REFERRAL'),
    STREAK_BONUS: t('coins.reasons.STREAK_BONUS'),
    PROMO_CODE: t('coins.reasons.PROMO_CODE'),
    IAP_PURCHASE: t('coins.reasons.IAP_PURCHASE'),
    IAP_REFUND: t('coins.reasons.IAP_REFUND'),
    CUSTOM_QUESTION: t('coins.reasons.CUSTOM_QUESTION'),
    PACK_UNLOCK: t('coins.reasons.PACK_UNLOCK'),
    STREAK_SAVE: t('coins.reasons.STREAK_SAVE'),
    ADMIN_ADJUSTMENT: t('coins.reasons.ADMIN_ADJUSTMENT'),
    PREDICTION: t('coins.reasons.PREDICTION'),
    PHOTO_WIN: t('coins.reasons.PHOTO_WIN'),
    AI_QUESTIONS: t('coins.reasons.AI_QUESTIONS'),
  };
  return (reason) => labels[reason] ?? t('coins.reasons.OTHER');
}

/** Coin ledger, newest first (PLAN.md §4.8). */
export function CoinHistory() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormatCoins();
  const relative = useRelativeTime();
  const reasonLabel = useReasonLabel();
  const history = useCoinHistory();
  const items = history.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Card>
      <AppText variant="heading">{t('coins.history.title')}</AppText>
      {history.isPending ? (
        <LoadingView compact />
      ) : history.isError && items.length === 0 ? (
        <InlineError error={history.error} onRetry={() => void history.refetch()} />
      ) : items.length === 0 ? (
        <EmptyView compact icon={Coins} hue="sun" title={t('coins.history.empty')} />
      ) : (
        <View style={styles.list}>
          {items.map((tx) => (
            <View key={tx.id} style={[styles.row, { borderColor: colors.border }]}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{reasonLabel(tx.reason)}</AppText>
                <AppText variant="caption">{relative(tx.createdAt)}</AppText>
              </View>
              <AppText variant="heading" color={tx.amount >= 0 ? 'accentText' : 'pinkText'}>
                {tx.amount >= 0 ? `+${format(tx.amount)}` : `−${format(Math.abs(tx.amount))}`}
              </AppText>
            </View>
          ))}
          {history.hasNextPage ? (
            <PillButton
              variant="ghost"
              size="sm"
              label={t('coins.history.more')}
              loading={history.isFetchingNextPage}
              onPress={() => void history.fetchNextPage()}
            />
          ) : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: {
    flex: 1,
  },
});
