import { Pressable, StyleSheet, Text } from 'react-native';

import { onColor, useTheme } from '@/theme';

import { Icon, type IconComponent } from './Icon';

type Props = {
  /** Lucide icon (e.g. `Settings`). */
  icon: IconComponent;
  /** Accessibility label — required, the button has no visible text. */
  label: string;
  onPress: () => void;
  badge?: number;
};

export function IconButton({ icon, label, onPress, badge }: Props) {
  const { colors, radii, fonts, shadows } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.pill,
          boxShadow: shadows.card,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon icon={icon} size={20} color={colors.text} />
      {badge ? (
        <Text
          style={[
            styles.badge,
            { backgroundColor: colors.pink, color: onColor(colors.pink), borderRadius: radii.pill, fontFamily: fonts.bodyBold },
          ]}
        >
          {badge}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    paddingHorizontal: 4,
    fontSize: 11,
    textAlign: 'center',
    overflow: 'hidden',
  },
});
