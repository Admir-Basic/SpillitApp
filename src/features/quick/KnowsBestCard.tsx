import * as Haptics from 'expo-haptics';
import { Trophy } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { MemberLite, QuickSummaryKnowsBestItem } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { celebrate } from '@/components/Confetti';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { listEntering } from '@/lib/motion';
import { useSessionStore } from '@/stores/session';
import { onColor, useTheme } from '@/theme';

import { GuestChip } from './GuestChip';
import { HOT_SEAT_ICON } from './QuickModePicker';

/** Games whose "I know them best" confetti already fired in this app session. */
const celebrated = new Set<string>();

export type RankedKnower = QuickSummaryKnowsBestItem & { rank: number; leader: boolean };

/** Rows come best-first from the API; ties share a place (1, 1, 3…). Leaders = top score, if anyone matched at all. */
export function rankKnowsBest(rows: QuickSummaryKnowsBestItem[]): RankedKnower[] {
  const top = rows[0]?.matches ?? 0;
  let rank = 0;
  return rows.map((row, i) => {
    if (i === 0 || row.matches !== rows[i - 1]?.matches) rank = i + 1;
    return { ...row, rank, leader: top > 0 && row.matches === top };
  });
}

type Props = {
  gameId: string;
  /** The person who was in the hot seat (never ranked). */
  target: MemberLite | null | undefined;
  rows: QuickSummaryKnowsBestItem[];
  guestIds: string[] | undefined;
};

/**
 * Hot seat summary (PLAN §3.8): "Who knows {name} best" — per player how often they picked what the person in the
 * hot seat picked. Leader(s) highlighted; confetti once if that's me.
 */
export function KnowsBestCard({ gameId, target, rows, guestIds }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const myId = useSessionStore((s) => s.user?.id);
  const ranked = rankKnowsBest(rows);
  const guests = new Set(guestIds ?? []);
  const targetIsMe = !!target && target.userId === myId;
  const iLead = !targetIsMe && ranked.some((r) => r.leader && r.member.userId === myId);

  useEffect(() => {
    if (!iLead || celebrated.has(gameId)) return;
    celebrated.add(gameId);
    celebrate();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [iLead, gameId]);

  const title = targetIsMe
    ? t('quick.hotSeat.knowsBestMeTitle')
    : target
      ? t('quick.hotSeat.knowsBestTitle', { name: target.nickname })
      : t('quick.hotSeat.knowsBestGenericTitle');

  return (
    <Card tone="pinkSoft" borderTone="pink">
      <View style={styles.head}>
        {target ? (
          <Avatar uri={target.avatarUrl} name={target.nickname} size={44} ring="pink" />
        ) : (
          <IconTile icon={HOT_SEAT_ICON} hue="pink" tone="solid" size={44} />
        )}
        <AppText variant="heading" style={styles.flex}>
          {title}
        </AppText>
      </View>
      {ranked.length === 0 ? <AppText variant="caption">{t('quick.hotSeat.knowsBestEmpty')}</AppText> : null}
      {ranked.map((row, i) => {
        const score = t('quick.hotSeat.score', { matches: row.matches, total: row.total });
        const badgeBg = row.leader ? colors.sun : colors.surfaceAlt;
        return (
          <Animated.View
            key={row.member.userId}
            entering={listEntering(i)}
            accessible
            accessibilityLabel={`${t('quick.hotSeat.place', { rank: row.rank })}: ${row.member.nickname}, ${score}`}
            style={[
              styles.row,
              { backgroundColor: row.leader ? colors.sunSoft : colors.surface, borderColor: row.leader ? colors.sun : colors.border, borderRadius: radii.input },
            ]}
          >
            <View style={[styles.rank, { backgroundColor: badgeBg, borderRadius: radii.pill }]}>
              {row.leader ? (
                <Icon icon={Trophy} size={16} color={onColor(badgeBg)} />
              ) : (
                <AppText variant="label" color="text">
                  {row.rank}
                </AppText>
              )}
            </View>
            <Avatar uri={row.member.avatarUrl} name={row.member.nickname} size={36} ring="surface" />
            <View style={styles.name}>
              <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
                {row.member.nickname}
              </AppText>
              {guests.has(row.member.userId) ? <GuestChip /> : null}
            </View>
            <AppText variant={row.leader ? 'heading' : 'bodyStrong'} color={row.leader ? 'sunText' : 'text'} style={styles.score}>
              {score}
            </AppText>
          </Animated.View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
  },
  rank: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shrink: {
    flexShrink: 1,
  },
  score: {
    fontVariant: ['tabular-nums'],
  },
});
