import { useColorScheme } from 'react-native';

import { alpha, linearGradient, onColor, onGradient } from './contrast';
import { useThemePreferenceStore } from './preference';
import { palette, radii, resultBarColors, sizes, type ColorToken, type ThemeName } from './tokens';
import { fontFamily } from './typography';

type Colors = (typeof palette)[ThemeName];

/** Accent hues used for variety (group colors, presets, member tiles…). */
export const HUES = ['primary', 'pink', 'sky', 'sun', 'accent'] as const;
export type Hue = (typeof HUES)[number];

export type HueColors = {
  /** Solid fill (stripes, tiles, selected states). */
  fill: string;
  /** Readable foreground on `fill` (onColor). */
  on: string;
  /** Tinted background for chips / calm cards. */
  soft: string;
  /** Hue-colored text that reads on bg / surface / soft. */
  text: string;
};

/** Stable hue for an id / name (same input → same color everywhere). */
export function hueFromKey(key: string): Hue {
  const hash = [...key].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return HUES[hash % HUES.length] ?? 'primary';
}

function hueColors(colors: Colors, hue: Hue): HueColors {
  const fill = colors[hue];
  return {
    fill,
    on: onColor(fill),
    soft: colors[`${hue}Soft` as ColorToken],
    text: colors[`${hue}Text` as ColorToken],
  };
}

export type Theme = {
  name: ThemeName;
  isDark: boolean;
  colors: Colors;
  radii: typeof radii;
  fonts: typeof fontFamily;
  resultBarColors: typeof resultBarColors;
  sizes: typeof sizes;
  hue: (hue: Hue) => HueColors;
  /** Gradient stop lists (pass to `linearGradient` / `onGradient`). */
  gradients: {
    /** Violet card / selected state. */
    primary: readonly string[];
    /** "Look at me" — READY slot, hero moments. */
    hot: readonly string[];
  };
  /** boxShadow strings (RN new architecture). */
  shadows: {
    /** Lifts cards off the background in light mode; none in dark. */
    card: string | undefined;
    /** Neon glow in a color (dark) / soft colored shadow (light). */
    glow: (color: string) => string;
  };
};

/**
 * Current theme: the user's choice from Settings (default dark), or the system scheme when
 * they pick "System". Colors only ever come from here.
 */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  const preference = useThemePreferenceStore((s) => s.preference);
  const name: ThemeName = preference === 'system' ? (scheme === 'light' ? 'light' : 'dark') : preference;
  const colors = palette[name];
  const isDark = name === 'dark';

  return {
    name,
    isDark,
    colors,
    radii,
    fonts: fontFamily,
    resultBarColors,
    sizes,
    hue: (hue) => hueColors(colors, hue),
    gradients: {
      primary: [colors.primary, colors.primaryDeep],
      hot: [colors.primaryDeep, colors.primary, colors.pink],
    },
    shadows: {
      card: isDark ? undefined : `0px 4px 14px ${alpha(colors.primary, 0.08)}`,
      glow: (color) => (isDark ? `0px 0px 22px ${alpha(color, 0.45)}` : `0px 6px 18px ${alpha(color, 0.28)}`),
    },
  };
}

export { alpha, linearGradient, onColor, onGradient };
