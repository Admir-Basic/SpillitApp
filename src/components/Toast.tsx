import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { onColor, useTheme } from '@/theme';

import { AppText } from './AppText';

type ToastState = { id: number; message: string | null };

const useToastStore = create<ToastState>()(() => ({ id: 0, message: null }));

const TOAST_MS = 2600;

/** Short confirmation pill at the top of the screen. Note: RN Modals (sheets) cover it — close them first. */
export function showToast(message: string): void {
  useToastStore.setState((s) => ({ id: s.id + 1, message }));
}

/** Mounted once in the root layout. */
export function ToastHost() {
  const { colors, radii, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const { id, message } = useToastStore();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => useToastStore.setState({ message: null }), TOAST_MS);
    return () => clearTimeout(timer);
  }, [id, message]);

  if (!message) return null;

  return (
    <Animated.View
      key={id}
      entering={FadeInUp.springify()}
      exiting={FadeOutUp}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          top: insets.top + 12,
          backgroundColor: colors.primaryDeep,
          borderColor: colors.primary,
          borderRadius: radii.pill,
          boxShadow: shadows.glow(colors.primary),
        },
      ]}
    >
      <AppText variant="bodyStrong" center style={{ color: onColor(colors.primaryDeep) }}>
        {message}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '88%',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 2,
  },
});
