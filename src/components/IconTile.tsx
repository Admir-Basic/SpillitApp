import { StyleSheet, View } from 'react-native';

import { alpha, type Hue, onColor, useTheme } from '@/theme';

import { Icon, type IconComponent } from './Icon';

/** Theme hues plus `danger` (errors) — `danger` has no `*Soft`/`*Text` token, so it's derived here. */
export type TileHue = Hue | 'danger';

type Props = {
  icon: IconComponent;
  hue?: TileHue;
  size?: number;
  /**
   * `soft` (default): tinted `soft` background + hue `text` icon — for tiles on `bg` / `surface`.
   * `solid`: hue `fill` background + `on` (onColor) icon — for tiles on a same-hue soft card.
   */
  tone?: 'soft' | 'solid';
  /** Raw background override (e.g. `colors.surface` for a selected row). Icon stays the hue's `text` color unless `color` is given. */
  background?: string;
  /** Icon color override — must be contrast-safe on the background (onColor / onGradient / `*Text`). */
  color?: string;
  /** Small corner badge (e.g. `Plus` for "add" actions). */
  badge?: IconComponent;
  badgeHue?: Hue;
  /** Ring around the badge — the color of whatever the tile sits on. Defaults to `colors.bg`. */
  badgeRing?: string;
  /** Accessible label; tiles are decorative (hidden from screen readers) without one. */
  label?: string;
};

/** Rounded tile with a lucide icon — the UI-chrome replacement for EmojiTile (which stays for content emoji). */
export function IconTile({
  icon,
  hue = 'primary',
  size = 48,
  tone = 'soft',
  background,
  color,
  badge,
  badgeHue = 'accent',
  badgeRing,
  label,
}: Props) {
  const { colors, radii, hue: getHue } = useTheme();
  const h =
    hue === 'danger'
      ? { fill: colors.danger, on: onColor(colors.danger), soft: alpha(colors.danger, 0.16), text: colors.danger }
      : getHue(hue);
  const solid = tone === 'solid' && !background;
  const bg = background ?? (solid ? h.fill : h.soft);
  const fg = color ?? (solid ? h.on : h.text);
  const badgeSize = Math.max(18, Math.round(size * 0.38));
  const b = getHue(badgeHue);

  return (
    <View
      accessible={!!label}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.min(radii.card, Math.round(size * 0.32)),
          backgroundColor: bg,
        },
      ]}
    >
      <Icon icon={icon} size={Math.round(size * 0.5)} color={fg} />
      {badge ? (
        <View
          style={[
            styles.badge,
            {
              width: badgeSize,
              height: badgeSize,
              right: -Math.round(badgeSize * 0.25),
              bottom: -Math.round(badgeSize * 0.25),
              borderRadius: radii.pill,
              backgroundColor: b.fill,
              borderColor: badgeRing ?? colors.bg,
            },
          ]}
        >
          <Icon icon={badge} size={Math.round(badgeSize * 0.62)} color={b.on} strokeWidth={3} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
});
