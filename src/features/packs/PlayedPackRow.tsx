import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ActiveGroupPack } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { ProgressBar } from '@/components/ProgressBar';
import { useSessionStore } from '@/stores/session';
import { linearGradient, useTheme } from '@/theme';

import { DEFAULT_PACK_EMOJI, usePackGradient } from './packVisuals';
import { PackGlyph } from './PackGlyph';

type Props = {
  item: ActiveGroupPack;
  onPress: () => void;
};

/** "Already played / active" row: who bought it and how many questions are left (PLAN.md §4.6). */
export function PlayedPackRow({ item, onPress }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const myId = useSessionStore((s) => s.user?.id);
  const { stops } = usePackGradient(item.pack.color);
  const usedUp = item.remainingQuestions <= 0;

  const buyer =
    item.paidWith === 'FREE'
      ? t('packs.played.free')
      : item.paidWith === 'PROMO'
        ? t('packs.played.promo')
        : item.boughtBy
          ? item.boughtBy.userId === myId
            ? t('packs.played.boughtByMe')
            : t('packs.played.boughtBy', { name: item.boughtBy.nickname })
          : t('packs.played.boughtByUnknown');

  const progressLabel = usedUp
    ? t('packs.played.usedUp')
    : t('packs.played.left', { count: item.remainingQuestions, total: item.totalQuestions });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.pack.name}. ${buyer}. ${progressLabel}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={[styles.tile, { backgroundImage: linearGradient(stops), backgroundColor: stops[0], borderRadius: radii.input }]}>
        <PackGlyph emoji={item.pack.emoji ?? DEFAULT_PACK_EMOJI} iconUrl={item.pack.iconUrl} size={32} emojiStyle={styles.emoji} />
      </View>
      <View style={styles.body}>
        <View style={styles.top}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {item.pack.name}
          </AppText>
          <AppText variant="label" style={{ color: usedUp ? colors.pinkText : colors.skyText }}>
            {progressLabel}
          </AppText>
        </View>
        <AppText variant="caption" numberOfLines={1}>
          {buyer}
        </AppText>
        <ProgressBar progress={item.totalQuestions > 0 ? item.remainingQuestions / item.totalQuestions : 0} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tile: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
});
