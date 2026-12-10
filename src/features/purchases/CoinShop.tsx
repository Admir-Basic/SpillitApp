import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import type { AppConfigStore } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { useFormatCoins } from '@/features/coins/format';
import { type Hue, useTheme } from '@/theme';

import { useStoreProducts, useStorePurchase } from './usePurchases';

type Props = {
  store: AppConfigStore;
  /** features.iap from config. */
  enabled: boolean;
};

/** Badges from config.store (unknown badge names are ignored). */
const BADGES = {
  bestForPacks: { hue: 'pink', key: 'store.badges.bestForPacks' },
  popular: { hue: 'sky', key: 'store.badges.popular' },
  bestValue: { hue: 'accent', key: 'store.badges.bestValue' },
} as const satisfies Record<string, { hue: Hue; key: string }>;

function badgeOf(badge: string | null) {
  return badge && badge in BADGES ? BADGES[badge as keyof typeof BADGES] : null;
}

/** Coin packs (PLAN.md §4.10): products from config.store, localized prices from the store (RevenueCat). */
export function CoinShop({ store, enabled }: Props) {
  const { t } = useTranslation();
  const { colors, radii, fonts, shadows } = useTheme();
  const format = useFormatCoins();
  const ids = store.coinProducts.map((p) => p.productId);
  const purchase = useStorePurchase();
  const usable = enabled && purchase.available;
  const products = useStoreProducts(usable ? ids : []);
  const processing = purchase.pending !== null && purchase.pending.groupId === null;

  const buy = async (productId: string) => {
    try {
      await purchase.buy(productId);
    } catch (err) {
      console.warn('[store] coin purchase failed', err);
      Alert.alert(t('store.failedTitle'), t('store.failedBody'));
    }
  };

  return (
    <Card>
      <AppText variant="heading">{t('store.title')}</AppText>
      {!usable ? (
        <AppText variant="caption" color="sunText">
          {enabled ? t('store.notAvailable') : t('store.disabled')}
        </AppText>
      ) : products.isError ? (
        <AppText variant="caption" color="sunText">
          {t('store.loadFailed')}
        </AppText>
      ) : null}
      {processing ? (
        <View style={[styles.processing, { backgroundColor: colors.skySoft, borderRadius: radii.input }]}>
          <ActivityIndicator color={colors.highlight} />
          <AppText variant="bodyStrong" style={[styles.flex, { color: colors.skyText }]}>
            {t('store.processingCoins')}
          </AppText>
        </View>
      ) : null}

      <View style={styles.grid}>
        {store.coinProducts.map((product) => {
          const price = products.data?.[product.productId]?.priceString;
          const disabled = !usable || !price || purchase.buying !== null || processing;
          const badge = badgeOf(product.badge);
          const badgeHue = badge?.hue ?? null;
          return (
            <Pressable
              key={product.productId}
              accessibilityRole="button"
              accessibilityState={{ disabled, busy: purchase.buying === product.productId }}
              accessibilityLabel={t('store.productLabel', { amount: format(product.coins), price: price ?? '' })}
              disabled={disabled}
              onPress={() => void buy(product.productId)}
              style={({ pressed }) => [
                styles.tile,
                {
                  backgroundColor: badgeHue ? colors.surfaceAlt : colors.surface,
                  borderColor: badgeHue ? colors[badgeHue] : colors.border,
                  borderRadius: radii.input,
                  boxShadow: badgeHue && !disabled ? shadows.glow(colors[badgeHue]) : undefined,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                },
              ]}
            >
              {badge ? (
                <Chip label={t(badge.key)} hue={badge.hue} tone="solid" style={styles.center} />
              ) : (
                <View style={styles.badgeSpace} />
              )}
              <AppText style={styles.coinGlyph}>{t('coins.glyph')}</AppText>
              <AppText style={[styles.coins, { color: colors.text, fontFamily: fonts.displayExtraBold }]}>
                {format(product.coins)}
              </AppText>
              {purchase.buying === product.productId ? (
                <ActivityIndicator color={colors.highlight} />
              ) : (
                <AppText variant="bodyStrong" color={price ? 'highlight' : 'textMuted'}>
                  {price ?? (usable && products.isPending ? '…' : t('store.priceUnavailable'))}
                </AppText>
              )}
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 2,
  },
  center: {
    alignSelf: 'center',
  },
  badgeSpace: {
    height: 24,
  },
  coinGlyph: {
    fontSize: 26,
    lineHeight: 32,
  },
  coins: {
    fontSize: 22,
    lineHeight: 28,
  },
  processing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  flex: {
    flex: 1,
  },
});
