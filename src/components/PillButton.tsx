import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { linearGradient, onColor, onGradient, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';

type Variant = 'accent' | 'primary' | 'soft' | 'ghost' | 'danger';

type Props = {
  label: string;
  onPress?: () => void;
  /**
   * Hierarchy: `accent` = main CTA (lime) · `primary` = strong secondary (violet gradient) ·
   * `soft` = tinted tertiary · `ghost` = outlined, quiet · `danger` = destructive (outlined red).
   */
  variant?: Variant;
  size?: 'md' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
};

export function PillButton({
  label,
  onPress,
  variant = 'accent',
  size = 'md',
  disabled = false,
  loading = false,
  accessibilityHint,
}: Props) {
  const { colors, radii, fonts, gradients, shadows } = useTheme();
  const inactive = disabled || loading;

  const look = {
    accent: {
      bg: colors.accent,
      image: undefined,
      border: colors.accent,
      text: onColor(colors.accent),
      shadow: shadows.glow(colors.accent),
    },
    primary: {
      bg: colors.primary,
      image: linearGradient(gradients.primary),
      border: 'transparent',
      text: onGradient(gradients.primary),
      shadow: shadows.glow(colors.primary),
    },
    soft: {
      bg: colors.primarySoft,
      image: undefined,
      border: colors.primarySoft,
      text: colors.primaryText,
      shadow: undefined,
    },
    ghost: { bg: 'transparent', image: undefined, border: colors.border, text: colors.text, shadow: undefined },
    danger: { bg: 'transparent', image: undefined, border: colors.danger, text: colors.danger, shadow: undefined },
  }[variant];

  return (
    <PressableScale
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      accessibilityHint={accessibilityHint}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.base,
        size === 'sm' && styles.small,
        {
          borderRadius: radii.pill,
          backgroundColor: look.bg,
          backgroundImage: look.image,
          borderColor: look.border,
          boxShadow: disabled || size === 'sm' ? undefined : look.shadow,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={look.text} />
      ) : (
        <Text
          style={[styles.label, size === 'sm' && styles.smallLabel, { color: look.text, fontFamily: fonts.displayBold }]}
        >
          {label}
        </Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  small: {
    minHeight: 40,
    paddingHorizontal: 18,
  },
  label: {
    fontSize: 18,
  },
  smallLabel: {
    fontSize: 15,
  },
});
