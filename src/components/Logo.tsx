import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { palette } from '@/theme/tokens';

import { AppText } from './AppText';

/**
 * Spillit logo. Paths mirror scripts/brand.mjs (the source for the app icon, splash and favicons) —
 * change both together, then run `pnpm brand`. Brand colors are fixed (palette.dark) in both themes.
 */
export const MARK = {
  bubble: 'M552 179a283 283 0 1 1-168 511c-25 52-66 96-118 122 22-48 50-110 64-172A283 283 0 0 1 552 179Z',
  drop: 'M252 834c26 38 46 66 46 96a46 46 0 0 1-92 0c0-30 20-58 46-96Z',
  eyes: [
    { cx: 500, cy: 452, rx: 42, ry: 62 },
    { cx: 642, cy: 452, rx: 42, ry: 62 },
  ],
  sparkles: [
    { cx: 516, cy: 424, r: 14 },
    { cx: 658, cy: 424, r: 14 },
  ],
};
/** Visual centre of the mark in its 1024 box (scaling origin, same as scripts/brand.mjs). */
export const MARK_CENTER = { x: 520, y: 578 };
const brand = palette.dark;

function MarkShapes() {
  return (
    <>
      <Path d={MARK.bubble} fill={brand.accent} />
      <Path d={MARK.drop} fill={brand.pink} />
      {MARK.eyes.map((e) => (
        <Ellipse key={e.cx} {...e} fill={brand.onLight} />
      ))}
      {MARK.sparkles.map((s) => (
        <Circle key={s.cx} {...s} fill={brand.onDark} />
      ))}
    </>
  );
}

/** The mark on its violet app-icon tile (reads on light and dark backgrounds). */
export function LogoMark({ size = 40, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size }, style]} accessible={false}>
      <Svg width={size} height={size} viewBox="0 0 1024 1024">
        <Defs>
          <LinearGradient id="spillitTile" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={brand.primary} />
            <Stop offset="1" stopColor={brand.primaryDeep} />
          </LinearGradient>
        </Defs>
        <Rect width={1024} height={1024} rx={232} fill="url(#spillitTile)" />
        {/* same placement as the app icon: scale 0.8 around the mark's visual centre (520, 578) */}
        <G transform={`translate(${512 - 520 * 0.8} ${512 - 578 * 0.8}) scale(0.8)`}>
          <MarkShapes />
        </G>
      </Svg>
    </View>
  );
}


/** Mark + "Spillit" wordmark (home header, onboarding). */
export function Logo({ size = 40, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const { t } = useTranslation();
  return (
    <View
      style={[styles.row, style]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={t('common.appName')}
    >
      <LogoMark size={size} />
      <AppText variant="hero" color="highlight" style={{ fontSize: size * 0.8, lineHeight: size }}>
        {t('common.appName')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
