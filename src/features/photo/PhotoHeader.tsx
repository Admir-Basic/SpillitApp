import { Camera, Clock, Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { MemberLite, PhotoChallenge } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { ProgressBar } from '@/components/ProgressBar';
import { formatDay, timeUntil } from '@/lib/time';
import { useTheme } from '@/theme';

import { isPhotoOpen } from './photo';

type Props = {
  challenge: PhotoChallenge;
  now: number;
};

/** Top of the challenge screen: the prompt (big), time left until it closes and "N of M sent". */
export function PhotoHeader({ challenge, now }: Props) {
  const { t, i18n } = useTranslation();
  const closed = challenge.status === 'CLOSED';
  const open = isPhotoOpen(challenge, now);
  const total = Math.max(challenge.memberCount, challenge.submissionsCount, 1);

  return (
    <View style={styles.header}>
      <Chip label={t('photo.title')} hue="pink" icon={Camera} />
      <AppText variant="hero" accessibilityRole="header">
        {challenge.prompt}
      </AppText>
      <View style={styles.meta}>
        {closed ? (
          <Chip label={t('photo.closedOn', { date: formatDay(challenge.forDate, i18n.language) })} tone="neutral" icon={Lock} />
        ) : (
          <Chip
            label={open ? t('photo.timeLeft', timeUntil(challenge.closesAt, now)) : t('photo.closing')}
            hue="sun"
            icon={Clock}
          />
        )}
        <AppText variant="label" color="text">
          {t('photo.progress', { sent: challenge.submissionsCount, total: challenge.memberCount })}
        </AppText>
      </View>
      {closed ? null : <ProgressBar progress={challenge.submissionsCount / total} />}
    </View>
  );
}

type MembersProps = {
  title: string;
  members: MemberLite[];
};

/** "Already sent" / "Still to send": avatar + name pills. Renders nothing for an empty list. */
export function PhotoMembersRow({ title, members }: MembersProps) {
  const { colors, radii } = useTheme();
  if (members.length === 0) return null;
  return (
    <View style={styles.members}>
      <AppText variant="label">{title}</AppText>
      <View style={styles.pills}>
        {members.map((m) => (
          <View
            key={m.userId}
            style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.pill }]}
          >
            <Avatar uri={m.avatarUrl} name={m.nickname} size={24} ring="surface" />
            <AppText variant="label" color="text" numberOfLines={1} style={styles.name}>
              {m.nickname}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 12,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  members: {
    gap: 8,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 4,
    borderWidth: 1,
    maxWidth: '100%',
  },
  name: {
    flexShrink: 1,
  },
});
