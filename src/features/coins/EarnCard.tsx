import { Clapperboard, Flame, Sun, UserPlus, Vote } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { AppConfig, CoinsSummary } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import { useRewardedAd } from '@/features/ads/useRewardedAd';

import { CoinRow } from './CoinRow';
import { useFormatCoins } from './format';

type Props = {
  config: AppConfig;
  coins: CoinsSummary | undefined;
};

/** "Earn" list (PLAN.md §4.8, §7.1) — every amount comes from GET /v1/config. */
export function EarnCard({ config, coins }: Props) {
  const { t } = useTranslation();
  const format = useFormatCoins();
  const { rewards, premium, features } = config;
  const plus = (n: number) => t('coins.plus', { amount: format(n) });
  const ad = useRewardedAd({ devClaim: coins?.adDevClaim ?? false });
  const adsOn = features.rewardedAds !== false && ad.available;
  const left = coins?.adRewardsLeftToday ?? 0;

  return (
    <Card>
      <AppText variant="heading">{t('coins.earn.title')}</AppText>
      <View style={styles.list}>
        <CoinRow
          icon={Sun}
          hue="pink"
          title={t('coins.earn.firstAnswer')}
          subtitle={t('coins.earn.firstAnswerHint')}
          amount={plus(rewards.firstAnswerOfDay)}
        />
        <CoinRow
          icon={Vote}
          hue="sky"
          title={t('coins.earn.answer')}
          subtitle={
            coins?.isPremium
              ? t('coins.earn.answerPremium', { multiplier: premium.answerCoinMultiplier })
              : t('coins.earn.answerHint')
          }
          amount={plus(rewards.answer)}
        />
        {adsOn ? (
          <CoinRow
            icon={Clapperboard}
            hue="sun"
            title={t('coins.earn.video')}
            subtitle={t('coins.earn.videoHint', { count: rewards.rewardedAdPerDay })}
            amount={plus(rewards.rewardedAd)}
          />
        ) : null}
        {features.referrals !== false ? (
          <CoinRow
            icon={UserPlus}
            hue="primary"
            title={t('coins.earn.invite')}
            subtitle={t('coins.earn.inviteHint', { count: rewards.referralPerMonth })}
            amount={plus(rewards.referral)}
          />
        ) : null}
        <CoinRow
          icon={Flame}
          hue="accent"
          title={t('coins.earn.streak7')}
          amount={plus(rewards.streak7)}
        />
        <CoinRow
          icon={Flame}
          hue="pink"
          title={t('coins.earn.streak30')}
          amount={plus(rewards.streak30)}
        />
      </View>

      {adsOn ? (
        <View style={styles.video}>
          <PillButton
            label={
              left > 0
                ? t('ads.watch', { amount: format(rewards.rewardedAd) })
                : t('ads.noneLeft')
            }
            loading={ad.state !== 'idle'}
            disabled={!coins || left <= 0}
            onPress={() => void ad.watch()}
          />
          <AppText variant="caption" center>
            {left > 0 ? t('ads.leftToday', { count: left }) : t('ads.comeBackTomorrow')}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 14,
  },
  video: {
    gap: 8,
    marginTop: 4,
  },
});
