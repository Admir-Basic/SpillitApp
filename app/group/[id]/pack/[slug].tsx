import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CircleQuestionMark, Flag, Info, MessageSquareQuote } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useErrorMessage } from '@/api/errors';
import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import { useGetGroupPack } from '@/api/generated/endpoints/packs/packs';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { showToast } from '@/components/Toast';
import { CoinChip } from '@/features/coins/CoinChip';
import { useMyCoins } from '@/features/coins/coinsCache';
import { useFormatCoins } from '@/features/coins/format';
import { Expandable } from '@/features/packs/Expandable';
import {
  DEFAULT_PACK_EMOJI,
  isQuickPack,
  usePackGradient,
  usePackLockReason,
  usePackTags,
} from '@/features/packs/packVisuals';
import { goToVoting, usePackUnlock } from '@/features/packs/usePackUnlock';
import { useStoreProducts, useStorePurchase } from '@/features/purchases/usePurchases';
import { openQuickSetup, useQuickEnabled } from '@/features/quick/quick';
import { useGroupLive } from '@/features/realtime/hooks';
import { useAppConfig } from '@/hooks/useAppConfig';
import { linearGradient, useTheme } from '@/theme';
import { PackGlyph } from '@/features/packs/PackGlyph';

/** Pack detail (PLAN.md §4.6): hero, description, examples, how packs work, unlock with coins or real money. */
export default function PackDetailScreen() {
  const { id, slug } = useLocalSearchParams<{ id: string; slug: string }>();
  const groupId = id ?? '';
  const { t } = useTranslation();
  const { colors, radii, shadows, fonts } = useTheme();
  const format = useFormatCoins();
  const errorMessage = useErrorMessage();
  const { config } = useAppConfig();
  const group = useGetGroup(groupId, { query: { enabled: !!id } });
  const quickEnabled = useQuickEnabled();
  const coins = useMyCoins();
  const [awaitingStore, setAwaitingStore] = useState(false);
  const detail = useGetGroupPack(groupId, slug ?? '', {
    query: { enabled: !!id && !!slug, refetchInterval: awaitingStore ? 5_000 : false },
  });
  useGroupLive(id);

  const pack = detail.data?.pack;
  const { stops, fg } = usePackGradient(pack?.color);
  const tags = usePackTags();
  const lockReasonOf = usePackLockReason();
  const { unlock, isPending } = usePackUnlock(groupId, group.data?.name ?? '');

  const iapId = config?.features.iap === false ? null : (pack?.iapProductId ?? null);
  const products = useStoreProducts(iapId ? [iapId] : []);
  const store = useStorePurchase();
  const iapPrice = iapId ? products.data?.[iapId]?.priceString : undefined;

  // Real-money purchase: the backend webhook unlocks it → `pack:unlocked` refetches this detail.
  const owned = pack?.owned ?? false;
  // Navigating away unmounts this screen; the ref only guards against a double fire.
  const delivered = useRef(false);
  useEffect(() => {
    if (!awaitingStore || !owned || delivered.current) return;
    delivered.current = true;
    // QUICK packs have no daily slot — the detail itself switches to "Start a quick game".
    if (pack && isQuickPack(pack)) {
      showToast(t('quick.pack.unlocked', { name: pack.name }));
      return;
    }
    showToast(t('packs.unlocked', { name: pack?.name ?? '' }));
    goToVoting(groupId);
  }, [awaitingStore, owned, pack, groupId, t]);

  const buyWithMoney = async () => {
    if (!iapId) return;
    try {
      const outcome = await store.buy(iapId, { groupId });
      if (outcome === 'purchased') setAwaitingStore(true);
    } catch (err) {
      console.warn('[packs] store purchase failed', err);
      Alert.alert(t('store.failedTitle'), t('store.failedBody'));
    }
  };

  if (detail.isPending) return <LoadingView />;
  if (detail.isError || !pack) {
    return <ErrorView error={detail.error} onRetry={() => void detail.refetch()} />;
  }

  const lockReason = lockReasonOf(pack);
  // QUICK packs (PLAN §3.7): bought once per group, played in the quick game as often as you like.
  const quick = isQuickPack(pack);
  const quickOwned = quick && pack.owned;
  const isAdmin = group.data?.me.role === 'ADMIN';
  const active = !quick && pack.owned && (pack.remaining ?? 0) > 0;
  const balance = coins.data?.balance;
  const examples = detail.data.examples.filter((e) => e.trim().length > 0);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: pack.name, headerRight: () => <CoinChip groupId={groupId} /> }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.hero,
            {
              backgroundColor: stops[0],
              backgroundImage: linearGradient(stops),
              borderRadius: radii.card,
              boxShadow: shadows.glow(stops[stops.length - 1] ?? colors.primary),
            },
          ]}
        >
          <PackGlyph emoji={pack.emoji ?? DEFAULT_PACK_EMOJI} iconUrl={pack.iconUrl} size={88} emojiStyle={styles.heroEmoji} />
          <AppText variant="hero" center style={{ color: fg }}>
            {pack.name}
          </AppText>
          {pack.subtitle ? (
            <AppText variant="bodyStrong" center style={{ color: fg }}>
              {pack.subtitle}
            </AppText>
          ) : null}
          <AppText variant="label" center style={{ color: fg }}>
            {quick ? t('quick.pack.heroLabel') : t('packs.detail.perUnlock', { count: pack.questionsPerPurchase })}
          </AppText>
        </View>

        {tags(pack).length > 0 ? (
          <View style={styles.tags}>
            {tags(pack).map((tag) => (
              <Chip key={tag.key} label={tag.label} hue={tag.hue} tone={tag.tone} icon={tag.icon} size="md" />
            ))}
          </View>
        ) : null}

        {detail.data.description ? (
          <Expandable title={t('packs.detail.whatIsIt')} icon={Info} initiallyOpen>
            <AppText>{detail.data.description}</AppText>
          </Expandable>
        ) : null}

        {examples.length > 0 ? (
          <Expandable title={t('packs.detail.examples')} icon={MessageSquareQuote} hue="pink" initiallyOpen>
            {examples.map((example, i) => (
              <View
                key={i}
                style={[styles.example, { backgroundColor: colors.surfaceAlt, borderRadius: radii.input }]}
              >
                <AppText variant="bodyStrong">{example}</AppText>
              </View>
            ))}
          </Expandable>
        ) : null}

        <Expandable
          title={quick ? t('quick.pack.howTitle') : t('packs.detail.howTitle')}
          icon={CircleQuestionMark}
          hue="sky"
          initiallyOpen={quick}
        >
          {quick ? (
            <>
              <AppText>{t('quick.pack.how1')}</AppText>
              <AppText>{t('quick.pack.how2')}</AppText>
              <AppText>{t('quick.pack.how3')}</AppText>
            </>
          ) : (
            <>
              <AppText>{t('packs.detail.how1')}</AppText>
              <AppText>{t('packs.detail.how2', { count: pack.questionsPerPurchase })}</AppText>
              <AppText>{t('packs.detail.how3')}</AppText>
            </>
          )}
          {detail.data.poolSize > 0 ? (
            <AppText variant="caption">{t('packs.detail.pool', { count: detail.data.poolSize })}</AppText>
          ) : null}
        </Expandable>

        <Card tone={active || quickOwned ? 'skySoft' : lockReason ? 'surfaceAlt' : 'surface'}>
          {lockReason ? (
            <>
              <AppText variant="heading">{t('packs.detail.lockedTitle')}</AppText>
              <AppText>{lockReason}</AppText>
            </>
          ) : quickOwned ? (
            <>
              <AppText variant="heading" style={{ color: colors.skyText }}>
                {t('quick.pack.ownedTitle')}
              </AppText>
              <AppText>{t('quick.pack.ownedBody')}</AppText>
              {quickEnabled && isAdmin ? (
                <PillButton label={t('quick.card.startTitle')} onPress={() => openQuickSetup(groupId)} />
              ) : quickEnabled ? (
                <AppText variant="caption">{t('quick.pack.adminStarts')}</AppText>
              ) : null}
            </>
          ) : active ? (
            <>
              <AppText variant="heading" style={{ color: colors.skyText }}>
                {t('packs.detail.activeTitle')}
              </AppText>
              <AppText>{t('packs.detail.activeBody', { count: pack.remaining ?? 0 })}</AppText>
              <PillButton variant="primary" label={t('packs.detail.playNow')} onPress={() => goToVoting(groupId)} />
            </>
          ) : awaitingStore || store.pending?.groupId === groupId ? (
            <View style={styles.processing}>
              <ActivityIndicator color={colors.highlight} />
              <View style={styles.flex}>
                <AppText variant="heading">{t('store.processingTitle')}</AppText>
                <AppText variant="caption">{t('packs.detail.processingBody')}</AppText>
              </View>
            </View>
          ) : (
            <>
              <View style={styles.priceRow}>
                <AppText variant="label" style={styles.flex}>
                  {t('packs.detail.priceLabel')}
                </AppText>
                <AppText variant="title" style={{ color: colors.sunText, fontFamily: fonts.displayExtraBold }}>
                  {pack.priceCoins === 0 ? t('packs.priceFree') : t('packs.priceCoins', { amount: format(pack.priceCoins) })}
                </AppText>
              </View>
              <PillButton
                label={
                  pack.priceCoins === 0
                    ? t('packs.detail.getFree')
                    : t('packs.detail.unlockFor', { amount: format(pack.priceCoins) })
                }
                loading={isPending}
                disabled={!group.data}
                onPress={() => unlock(pack, balance)}
              />
              {pack.priceCoins > 0 && balance !== undefined ? (
                <AppText variant="caption" center>
                  {t('packs.detail.youHave', { amount: format(balance) })}
                </AppText>
              ) : null}
              {iapId && store.available && pack.priceCoins > 0 ? (
                iapPrice ? (
                  <PillButton
                    variant="soft"
                    label={t('packs.detail.buyFor', { price: iapPrice })}
                    loading={store.buying === iapId}
                    onPress={() => void buyWithMoney()}
                  />
                ) : products.isError ? (
                  <AppText variant="caption" center>
                    {errorMessage(products.error)}
                  </AppText>
                ) : null
              ) : null}
            </>
          )}
        </Card>

        <AppText variant="caption" center>
          {t('packs.detail.forEveryone')}
        </AppText>

        <Pressable
          accessibilityRole="link"
          hitSlop={8}
          onPress={() =>
            router.push({
              pathname: '/support/new',
              params: { category: 'PACK_PROBLEM', packSlug: pack.slug, groupId },
            })
          }
          style={styles.reportLink}
        >
          <Icon icon={Flag} size={16} color={colors.highlight} />
          <AppText variant="label" color="highlight">{t('packs.detail.reportProblem')}</AppText>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16,
  },
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  heroEmoji: {
    fontSize: 72,
    lineHeight: 86,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  example: {
    padding: 14,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  processing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  flex: {
    flex: 1,
  },
  reportLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
  },
});
