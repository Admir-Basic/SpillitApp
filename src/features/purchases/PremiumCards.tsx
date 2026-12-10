import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import type { AppConfig } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { PillButton } from '@/components/PillButton';
import { GroupPickerSheet } from '@/features/coins/GroupPickerSheet';
import { linearGradient, onGradient, useTheme } from '@/theme';

import { restorePurchases } from './revenuecat';
import { useStoreProducts, useStorePurchase } from './usePurchases';

type Props = {
  config: AppConfig;
  isPremium: boolean;
  /** Coins screen opened from a group → premium group is bought for it. */
  groupId?: string;
};

const MODAL_GAP_MS = 420;

/** Premium profile + Premium group (PLAN.md §7.3): perks from config, bought through RevenueCat when available. */
export function PremiumCards({ config, isPremium, groupId }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const { premiumProfileProductId, premiumGroupProductId } = config.store;
  const purchase = useStorePurchase();
  const usable = config.features.iap !== false && purchase.available;
  const products = useStoreProducts(usable ? [premiumProfileProductId, premiumGroupProductId] : []);
  const group = useGetGroup(groupId ?? '', { query: { enabled: !!groupId } });
  const [picking, setPicking] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const pending = purchase.pending;

  const buy = async (productId: string, forGroup?: string) => {
    try {
      await purchase.buy(productId, forGroup ? { groupId: forGroup } : {});
    } catch (err) {
      console.warn('[store] premium purchase failed', err);
      Alert.alert(t('store.failedTitle'), t('store.failedBody'));
    }
  };

  const restore = async () => {
    setRestoring(true);
    try {
      await restorePurchases();
      Alert.alert(t('store.restoredTitle'), t('store.restoredBody'));
    } catch (err) {
      console.warn('[store] restore failed', err);
      Alert.alert(t('store.failedTitle'), t('store.failedBody'));
    } finally {
      setRestoring(false);
    }
  };

  const priceOf = (id: string) => products.data?.[id]?.priceString;
  const profilePrice = priceOf(premiumProfileProductId);
  const groupPrice = priceOf(premiumGroupProductId);
  const groupIsPremium = group.data?.isPremium === true;
  const fg = onGradient(gradients.hot);

  const profilePerks = [
    t('premium.profile.perkNoAds'),
    t('premium.profile.perkCoins', { multiplier: config.premium.answerCoinMultiplier }),
    t('premium.profile.perkStreak', { count: config.premium.freeStreakSavesPerMonth }),
    t('premium.profile.perkBadge'),
  ];
  const groupPerks = [
    t('premium.group.perkNoAds'),
    t('premium.group.perkQuestions', { count: config.premium.groupBonusQuestions }),
    t('premium.group.perkRecap'),
  ];

  const buyButton = (opts: { price: string | undefined; productId: string; onPress: () => void; done: boolean; doneLabel: string }) => {
    if (opts.done) return <Chip label={opts.doneLabel} hue="accent" tone="solid" size="md" />;
    // Solid chip / surface pill: readable on the gradient card too.
    if (!usable) return <Chip label={t('common.comingSoon')} hue="sun" tone="solid" size="md" />;
    if (pending?.productId === opts.productId) {
      return (
        <View style={[styles.processing, { backgroundColor: colors.surface, borderRadius: radii.pill }]}>
          <ActivityIndicator color={colors.highlight} />
          <AppText variant="label" color="text">
            {t('store.processingTitle')}
          </AppText>
        </View>
      );
    }
    return (
      <PillButton
        size="sm"
        label={opts.price ? t('premium.buyFor', { price: opts.price }) : products.isPending ? '…' : t('store.priceUnavailable')}
        disabled={!opts.price || purchase.buying !== null}
        loading={purchase.buying === opts.productId}
        onPress={opts.onPress}
      />
    );
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="heading">{t('premium.title')}</AppText>

      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.primary,
            backgroundImage: linearGradient(gradients.hot),
            borderRadius: radii.card,
            boxShadow: shadows.glow(colors.pink),
          },
        ]}
      >
        <AppText variant="title" style={{ color: fg }}>
          {t('premium.profile.title')}
        </AppText>
        <AppText style={{ color: fg }}>{t('premium.profile.body')}</AppText>
        {profilePerks.map((perk) => (
          <AppText key={perk} variant="bodyStrong" style={{ color: fg }}>
            {t('premium.perkBullet', { perk })}
          </AppText>
        ))}
        <View style={styles.cta}>
          {buyButton({
            price: profilePrice,
            productId: premiumProfileProductId,
            onPress: () => void buy(premiumProfileProductId),
            done: isPremium,
            doneLabel: t('premium.profile.owned'),
          })}
        </View>
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.sun, borderWidth: 2, borderRadius: radii.card, boxShadow: shadows.glow(colors.sun) },
        ]}
      >
        <AppText variant="title">{t('premium.group.title')}</AppText>
        <AppText>
          {group.data ? t('premium.group.bodyFor', { name: group.data.name }) : t('premium.group.body')}
        </AppText>
        {groupPerks.map((perk) => (
          <AppText key={perk} variant="bodyStrong">
            {t('premium.perkBullet', { perk })}
          </AppText>
        ))}
        <View style={styles.cta}>
          {buyButton({
            price: groupPrice,
            productId: premiumGroupProductId,
            onPress: () => (groupId ? void buy(premiumGroupProductId, groupId) : setPicking(true)),
            done: groupIsPremium,
            doneLabel: t('premium.group.owned'),
          })}
        </View>
      </View>

      {usable ? (
        <Pressable accessibilityRole="button" onPress={() => void restore()} disabled={restoring} hitSlop={8}>
          <AppText variant="bodyStrong" color="highlight" center style={styles.link}>
            {restoring ? '…' : t('store.restore')}
          </AppText>
        </Pressable>
      ) : null}

      <GroupPickerSheet
        visible={picking}
        title={t('premium.group.pickGroup')}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setPicking(false);
          setTimeout(() => void buy(premiumGroupProductId, id), MODAL_GAP_MS);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  card: {
    padding: 20,
    gap: 8,
  },
  cta: {
    marginTop: 8,
    alignItems: 'flex-start',
  },
  processing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  link: {
    textDecorationLine: 'underline',
    paddingVertical: 6,
  },
});
