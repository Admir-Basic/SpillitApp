import { WifiOff } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { onColor, useTheme } from '@/theme';

import { useIsOnline } from './useIsOnline';

/**
 * "No connection" pill at the top while NetInfo reports no network (mounted once in the root layout).
 * Queries pause meanwhile (cached data stays) and refetch on reconnect — see api/queryClient.ts.
 * Screen readers: Android live region; iOS gets an explicit announcement (on change only).
 */
export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const online = useIsOnline();
  const previous = useRef(online);

  useEffect(() => {
    if (previous.current === online) return;
    previous.current = online;
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(online ? t('offline.back') : t('offline.banner'));
  }, [online, t]);

  if (online) return null;

  const fg = onColor(colors.sun);
  return (
    <Animated.View
      entering={FadeInUp.duration(220)}
      exiting={FadeOutUp.duration(180)}
      pointerEvents="none"
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${t('offline.banner')}. ${t('offline.hint')}`}
      style={[
        styles.banner,
        {
          top: insets.top + 6,
          backgroundColor: colors.sun,
          borderRadius: radii.pill,
          boxShadow: shadows.glow(colors.sun),
        },
      ]}
    >
      <Icon icon={WifiOff} size={16} color={fg} strokeWidth={2.6} />
      <AppText variant="label" style={{ color: fg }} numberOfLines={1}>
        {t('offline.banner')}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
});
