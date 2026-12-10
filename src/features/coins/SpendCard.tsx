import { Gift, LifeBuoy, MessageSquarePlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { AppConfig } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';

import { CoinRow } from './CoinRow';
import { useFormatCoins } from './format';

/** "Spend" info (PLAN.md §4.8) — prices from GET /v1/config; the actions live in the group (Voting / Packs). */
export function SpendCard({ config }: { config: AppConfig }) {
  const { t } = useTranslation();
  const format = useFormatCoins();
  const { prices, features } = config;
  const price = (n: number) => t('coins.price', { amount: format(n) });

  return (
    <Card>
      <AppText variant="heading">{t('coins.spend.title')}</AppText>
      <View style={styles.list}>
        {features.customQuestions !== false ? (
          <CoinRow
            icon={MessageSquarePlus}
            hue="primary"
            title={t('coins.spend.ask')}
            subtitle={t('coins.spend.askHint')}
            amount={price(prices.customQuestion)}
            amountColor="sunText"
          />
        ) : null}
        {features.packs !== false ? (
          <CoinRow
            icon={Gift}
            hue="pink"
            title={t('coins.spend.pack')}
            subtitle={t('coins.spend.packHint')}
            amount={t('coins.priceFrom', { amount: format(prices.packUnlockDefault) })}
            amountColor="sunText"
          />
        ) : null}
        {features.streakSave !== false ? (
          <CoinRow
            icon={LifeBuoy}
            hue="sun"
            title={t('coins.spend.streak')}
            subtitle={t('coins.spend.streakHint')}
            amount={price(prices.streakSave)}
            amountColor="sunText"
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 14,
  },
});
