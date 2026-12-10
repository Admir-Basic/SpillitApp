import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { type ColorToken, useTheme } from '@/theme';

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Background token; tinted tones (`primarySoft`, `sunSoft`…) for calm colored cards. */
  tone?: ColorToken;
  /** Border token (defaults to the subtle `border`). */
  borderTone?: ColorToken;
};

/** Rounded card. Never rotated — tilted text hurts readability (PLAN.md §12.4). */
export function Card({ children, style, tone = 'surface', borderTone = 'border' }: Props) {
  const { colors, radii, shadows } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors[tone],
          borderColor: colors[borderTone],
          borderRadius: radii.card,
          boxShadow: tone === 'surface' ? shadows.card : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 20,
    gap: 12,
    borderWidth: 1,
  },
});
