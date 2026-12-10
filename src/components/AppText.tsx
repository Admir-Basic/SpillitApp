import { StyleSheet, Text, type TextProps } from 'react-native';

import { type ColorToken, useTheme } from '@/theme';

type Variant = 'hero' | 'title' | 'heading' | 'body' | 'bodyStrong' | 'label' | 'caption';

type Props = TextProps & {
  variant?: Variant;
  color?: ColorToken;
  center?: boolean;
};

/** Themed text: every font/color comes from the theme. */
export function AppText({ variant = 'body', color, center, style, ...rest }: Props) {
  const { colors, fonts } = useTheme();
  const fontFamily = {
    hero: fonts.displayExtraBold,
    title: fonts.displayExtraBold,
    heading: fonts.displayBold,
    body: fonts.body,
    bodyStrong: fonts.bodySemiBold,
    label: fonts.bodySemiBold,
    caption: fonts.bodyMedium,
  }[variant];
  const fallbackColor: ColorToken = variant === 'caption' || variant === 'label' ? 'textMuted' : 'text';

  return (
    <Text
      {...rest}
      style={[
        styles[variant],
        { fontFamily, color: colors[color ?? fallbackColor] },
        center && styles.center,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  hero: { fontSize: 32, lineHeight: 38, letterSpacing: -0.5 },
  title: { fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  heading: { fontSize: 18, lineHeight: 24 },
  body: { fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 13, lineHeight: 18, letterSpacing: 0.4 },
  caption: { fontSize: 13, lineHeight: 18 },
  center: { textAlign: 'center' },
});
