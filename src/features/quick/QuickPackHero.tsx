import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PackBrief } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { DEFAULT_PACK_EMOJI, usePackGradient } from '@/features/packs/packVisuals';
import { PackGlyph } from '@/features/packs/PackGlyph';
import { linearGradient, useTheme } from '@/theme';

type Props = {
  pack: PackBrief;
  /** Line(s) under the pack name (e.g. "Quick game · 10 questions"). */
  subtitle?: string;
  compact?: boolean;
  children?: ReactNode;
};

/** The pack's gradient hero (lobby, summary): glyph, name, subtitle; text always onGradient. */
export function QuickPackHero({ pack, subtitle, compact = false, children }: Props) {
  const { colors, radii, shadows } = useTheme();
  const { stops, fg } = usePackGradient(pack.color);

  return (
    <View
      style={[
        styles.hero,
        compact && styles.compact,
        {
          backgroundColor: stops[0],
          backgroundImage: linearGradient(stops),
          borderRadius: radii.card,
          boxShadow: shadows.glow(stops[stops.length - 1] ?? colors.primary),
        },
      ]}
    >
      <PackGlyph
        emoji={pack.emoji ?? DEFAULT_PACK_EMOJI}
        iconUrl={pack.iconUrl}
        size={compact ? 52 : 80}
        emojiStyle={compact ? styles.emojiCompact : styles.emoji}
      />
      <AppText variant={compact ? 'title' : 'hero'} center style={{ color: fg }}>
        {pack.name}
      </AppText>
      {subtitle ? (
        <AppText variant="bodyStrong" center style={{ color: fg }}>
          {subtitle}
        </AppText>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  compact: {
    paddingVertical: 20,
    gap: 6,
  },
  emoji: {
    fontSize: 64,
    lineHeight: 78,
  },
  emojiCompact: {
    fontSize: 42,
    lineHeight: 52,
  },
});
