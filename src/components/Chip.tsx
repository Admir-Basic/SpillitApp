import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { type Hue, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconComponent } from './Icon';

type Props = {
  label: string;
  hue?: Hue;
  /** `solid` = filled hue with an onColor label · `soft` = tinted background with hue text · `neutral` = muted. */
  tone?: 'solid' | 'soft' | 'neutral';
  size?: 'sm' | 'md';
  /** Optional lucide icon before the label (same contrast-safe color as the label). */
  icon?: IconComponent;
  style?: StyleProp<ViewStyle>;
};

/** Small colored pill for tags and statuses; the label color is always contrast-safe. */
export function Chip({ label, hue = 'primary', tone = 'soft', size = 'sm', icon, style }: Props) {
  const { colors, radii, hue: getHue } = useTheme();
  const h = getHue(hue);
  const look =
    tone === 'solid'
      ? { bg: h.fill, fg: h.on }
      : tone === 'soft'
        ? { bg: h.soft, fg: h.text }
        : { bg: colors.surfaceAlt, fg: colors.textMuted };

  return (
    <View
      style={[styles.chip, size === 'md' && styles.md, { backgroundColor: look.bg, borderRadius: radii.pill }, style]}
    >
      {icon ? <Icon icon={icon} size={size === 'md' ? 16 : 13} color={look.fg} strokeWidth={2.6} /> : null}
      <AppText variant={size === 'md' ? 'bodyStrong' : 'label'} style={{ color: look.fg }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  md: {
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
});
