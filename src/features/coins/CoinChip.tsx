import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme';

import { useMyCoins } from './coinsCache';
import { useFormatCoins } from './format';

type Props = {
  /** Opens the coins screen in this group's context (premium group, promo packs, invite link). */
  groupId?: string;
};

/** 🪙 balance pill — tap opens the coins screen. Bumps when the balance changes (coins:updated). */
export function CoinChip({ groupId }: Props) {
  const { t } = useTranslation();
  const { colors, radii, fonts } = useTheme();
  const format = useFormatCoins();
  const coins = useMyCoins();
  const balance = coins.data?.balance;
  const scale = useSharedValue(1);
  const previous = useRef<number | undefined>(balance);

  useEffect(() => {
    if (previous.current !== undefined && balance !== undefined && balance !== previous.current) {
      scale.value = withSequence(withTiming(1.18, { duration: 140 }), withSpring(1));
    }
    previous.current = balance;
  }, [balance, scale]);

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('coins.chipLabel', { count: balance ?? 0 })}
      hitSlop={8}
      onPress={() => router.push(groupId ? { pathname: '/coins', params: { groupId } } : '/coins')}
    >
      <Animated.View
        style={[
          styles.chip,
          { backgroundColor: colors.sunSoft, borderColor: colors.sun, borderRadius: radii.pill },
          animated,
        ]}
      >
        <AppText style={styles.glyph}>{t('coins.glyph')}</AppText>
        <AppText style={{ color: colors.sunText, fontFamily: fonts.displayBold }}>
          {balance === undefined ? '…' : format(balance)}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 38,
    borderWidth: 1,
  },
  glyph: {
    fontSize: 16,
  },
});
