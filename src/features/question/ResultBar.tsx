import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';

import type { QuestionOption, QuestionResultOption } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AvatarStack } from '@/components/AvatarStack';
import { Chip } from '@/components/Chip';
import { useTheme } from '@/theme';

type Props = {
  result: QuestionResultOption;
  option: QuestionOption | undefined;
  rank: number;
  winner: boolean;
  /** Never show voters on anonymous questions (PLAN.md §5.3). */
  showVoters: boolean;
  /** Optional tag next to the label, e.g. "Amra's answer" on a hot-seat question (PLAN §3.8). */
  badge?: string;
};

/**
 * One thick result bar: avatar (pair for 2v2) / emoji inside on the left, voters at the end, percent
 * on the right. The fill animates from its current width, so live updates (socket) glide.
 */
export function ResultBar({ result, option, rank, winner, showVoters, badge }: Props) {
  const { colors, radii, sizes, resultBarColors } = useTheme();
  const fillColor = resultBarColors[rank % resultBarColors.length];
  const height = sizes.resultBarHeight;
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = withDelay(rank * 80, withTiming(result.percent, { duration: 600 }));
  }, [result.percent, rank, width]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${Math.max(width.value, 0)}%` }));
  const label = option?.label ?? result.key;
  const voters = showVoters ? result.voters : [];

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        {winner ? (
          <Animated.Text entering={ZoomIn.delay(500).springify()} style={styles.crown}>
            👑
          </Animated.Text>
        ) : null}
        <AppText variant={winner ? 'heading' : 'bodyStrong'} numberOfLines={1} style={styles.flex}>
          {label}
        </AppText>
        {badge ? <Chip label={badge} hue="pink" tone="solid" style={styles.badge} /> : null}
      </View>
      <View style={styles.barRow}>
        <View
          style={[
            styles.track,
            { height, backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radii.pill },
          ]}
        >
          <Animated.View
            style={[styles.fill, { backgroundColor: fillColor, borderRadius: radii.pill, minWidth: height }, fillStyle]}
          />
          <View style={styles.inner}>
            {option?.kind === 'member' ? (
              <Avatar uri={option.avatarUrl} name={option.label} size={height - 10} ring="surface" />
            ) : option?.kind === 'team' ? (
              <AvatarStack members={option.members} max={2} size={height - 10} ring="surface" />
            ) : (
              <View
                style={[
                  styles.emojiBubble,
                  { width: height - 10, height: height - 10, borderRadius: radii.pill, backgroundColor: colors.surface },
                ]}
              >
                <AppText style={styles.emoji}>{option?.emoji ?? '•'}</AppText>
              </View>
            )}
            <View style={styles.flex} />
            {voters.length > 0 ? <AvatarStack members={voters} max={3} size={26} ring="surface" /> : null}
          </View>
        </View>
        <Animated.View key={Math.round(result.percent)} entering={ZoomIn.duration(220)}>
          <AppText variant="heading" color={winner ? 'highlight' : 'text'} style={styles.percent}>
            {Math.round(result.percent)}%
          </AppText>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  crown: {
    fontSize: 18,
  },
  badge: {
    alignSelf: 'center',
    flexShrink: 1,
    maxWidth: '60%',
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  track: {
    flex: 1,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  emojiBubble: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  percent: {
    minWidth: 52,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  flex: {
    flex: 1,
  },
});
