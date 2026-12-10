import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { linearGradient, onGradient, useTheme } from '@/theme';

import { useFormatCoins } from './format';

type Props = {
  balance: number | undefined;
  isPremium: boolean;
};

const DELTA_VISIBLE_MS = 1_800;

/** Big balance on a neon gradient; a "+100" floats up when the balance changes (coins:updated). */
export function BalanceHero({ balance, isPremium }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients, shadows, fonts } = useTheme();
  const format = useFormatCoins();
  const fg = onGradient(gradients.primary);
  const scale = useSharedValue(1);
  const previous = useRef<number | undefined>(balance);
  const [delta, setDelta] = useState<{ id: number; amount: number } | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = balance;
    if (before === undefined || balance === undefined || balance === before) return;
    scale.value = withSequence(withTiming(1.12, { duration: 160 }), withSpring(1));
    const next = { id: Date.now(), amount: balance - before };
    // Deferred so the state update isn't synchronous inside the effect.
    const show = setTimeout(() => setDelta(next), 0);
    const hide = setTimeout(() => setDelta((d) => (d?.id === next.id ? null : d)), DELTA_VISIBLE_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [balance, scale]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View
      style={[
        styles.hero,
        {
          backgroundColor: colors.primary,
          backgroundImage: linearGradient(gradients.primary),
          borderRadius: radii.card,
          boxShadow: shadows.glow(colors.primary),
        },
      ]}
    >
      <AppText variant="label" style={{ color: fg }}>
        {t('coins.balanceLabel')}
      </AppText>
      <View style={styles.amountRow}>
        <AppText style={styles.coin}>{t('coins.glyph')}</AppText>
        <Animated.Text
          accessibilityLiveRegion="polite"
          style={[styles.amount, { color: fg, fontFamily: fonts.displayExtraBold }, animated]}
        >
          {balance === undefined ? '…' : format(balance)}
        </Animated.Text>
      </View>
      {delta ? (
        <Animated.View key={delta.id} entering={FadeInDown} exiting={FadeOutUp} style={styles.delta}>
          <Chip
            label={delta.amount > 0 ? `+${format(delta.amount)}` : `−${format(Math.abs(delta.amount))}`}
            hue={delta.amount > 0 ? 'accent' : 'pink'}
            tone="solid"
            size="md"
          />
        </Animated.View>
      ) : null}
      {isPremium ? <Chip label={t('premium.badge')} hue="sun" tone="solid" style={styles.center} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 26,
    paddingHorizontal: 20,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  coin: {
    fontSize: 36,
    lineHeight: 44,
  },
  amount: {
    fontSize: 44,
    lineHeight: 52,
  },
  center: {
    alignSelf: 'center',
  },
  delta: {
    position: 'absolute',
    top: 14,
    right: 14,
  },
});
