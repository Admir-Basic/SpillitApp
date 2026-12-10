import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { GroupSummary } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { AvatarStack } from '@/components/AvatarStack';
import { Chip } from '@/components/Chip';
import { Pulse } from '@/components/Pulse';
import { PressableScale } from '@/components/PressableScale';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useRelativeTime } from '@/lib/time';
import { type Hue, hueFromKey, useTheme } from '@/theme';

type Props = {
  group: GroupSummary;
  now: number;
  onPress: () => void;
};

/** First visible character of the name (emoji-safe) for the group tile. */
function initialOf(name: string): string {
  const first = [...name.trim()][0];
  return first ? first.toUpperCase() : '?';
}

/**
 * Home group card (PLAN.md §4.2): per-group color (stable hue from the id) on the left stripe and
 * the initial tile; status chip colored by state.
 */
export function GroupCard({ group, now, onPress }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue, shadows, fonts } = useTheme();
  const { limits } = useAppConfig();
  const relative = useRelativeTime();
  const groupHue = hue(hueFromKey(group.id));

  const pending = group.pendingCount > 0;
  let status: string;
  let statusHue: Hue | null = null;
  let statusTone: 'solid' | 'soft' | 'neutral' = 'neutral';
  if (pending) {
    status = t('home.status.pending', { count: group.pendingCount });
    statusHue = 'pink';
    statusTone = 'solid';
  } else if (!group.isActive) {
    status = limits
      ? t('home.status.waitingMembers', { count: group.memberCount, min: limits.minActiveMembers })
      : t('home.status.waitingMembersShort');
    statusHue = 'sun';
    statusTone = 'soft';
  } else if (group.answeredCount > 0) {
    status = t('home.status.answered');
    statusHue = 'sky';
    statusTone = 'soft';
  } else {
    status = t('home.status.idle');
  }

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${group.name}. ${status}`}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderRadius: radii.card,
          borderColor: pending ? colors.pink : colors.border,
          boxShadow: pending ? shadows.glow(colors.pink) : shadows.card,
        },
      ]}
    >
      <View style={[styles.stripe, { backgroundColor: groupHue.fill }]} />
      <View style={styles.body}>
        <View style={styles.top}>
          <View style={[styles.tile, { backgroundColor: groupHue.fill, borderRadius: radii.input }]}>
            <AppText style={[styles.initial, { color: groupHue.on, fontFamily: fonts.displayExtraBold }]}>
              {initialOf(group.name)}
            </AppText>
          </View>
          <View style={styles.titleCol}>
            <AppText variant="title" numberOfLines={1}>
              {group.name}
            </AppText>
            <AppText variant="caption">{relative(group.lastActivityAt, now)}</AppText>
          </View>
        </View>
        <View style={styles.bottom}>
          <Pulse active={pending} style={styles.statusWrap}>
            <Chip label={status} hue={statusHue ?? 'primary'} tone={statusTone} size="md" />
          </Pulse>
          <AvatarStack members={group.membersPreview} total={group.memberCount} size={30} />
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  stripe: {
    width: 6,
  },
  body: {
    flex: 1,
    padding: 16,
    gap: 14,
  },
  top: {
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
  initial: {
    fontSize: 24,
    lineHeight: 30,
  },
  titleCol: {
    flex: 1,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusWrap: {
    flexShrink: 1,
  },
});
