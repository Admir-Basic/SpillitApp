import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { QuickGameBrief } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { DEFAULT_PACK_EMOJI, usePackGradient } from '@/features/packs/packVisuals';
import { PackGlyph } from '@/features/packs/PackGlyph';
import { useRelativeTime } from '@/lib/time';
import { linearGradient, useTheme } from '@/theme';

type Props = {
  game: QuickGameBrief;
  now: number;
  onPress: () => void;
};

/** A finished round in "Recent games" → its summary. */
export function QuickRecentRow({ game, now, onPress }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const relative = useRelativeTime();
  const { stops } = usePackGradient(game.pack.color);
  const meta = [
    t('quick.recent.questions', { count: game.questionsPlayed }),
    t('quick.recent.players', { count: game.playersCount }),
    relative(game.finishedAt ?? game.createdAt, now),
  ].join(' · ');

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${game.pack.name}. ${meta}`}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.tile, { backgroundColor: stops[0], backgroundImage: linearGradient(stops), borderRadius: radii.input }]}>
        <PackGlyph emoji={game.pack.emoji ?? DEFAULT_PACK_EMOJI} iconUrl={game.pack.iconUrl} size={26} emojiStyle={styles.emoji} />
      </View>
      <View style={styles.body}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {game.pack.name}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          {meta}
        </AppText>
      </View>
      <Icon icon={ChevronRight} size={20} color={colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  tile: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  body: {
    flex: 1,
    gap: 1,
  },
});
