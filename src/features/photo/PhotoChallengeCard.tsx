import { Image } from 'expo-image';
import { Camera, ChevronRight, Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useGetPhotoOverview } from '@/api/generated/endpoints/photo/photo';
import type { GroupDetail, PhotoChallenge } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PressableScale } from '@/components/PressableScale';
import { Pulse } from '@/components/Pulse';
import { useLivePollInterval } from '@/features/realtime/hooks';
import { timeUntil, useNow } from '@/lib/time';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

import { isPhotoOpen, openPhotoChallenge, usePhotoEnabled } from './photo';

type Props = {
  group: GroupDetail;
  /**
   * The card is rendered twice on the Voting tab and shows up in exactly one place:
   * `top` = the open challenge is waiting for my photo (prominent, above the slots),
   * `bottom` = I already sent mine, or the challenge is closed (calm, below the slots).
   */
  placement: 'top' | 'bottom';
};

const THUMB = 56;

/**
 * Voting tab entry to the weekly photo challenge (PLAN §3.13) from `GET /groups/:id/photo`. Not a question slot:
 * pink → sun gradient + Camera while it waits for my photo. Nothing is rendered without a current challenge.
 */
export function PhotoChallengeCard({ group, placement }: Props) {
  const enabled = usePhotoEnabled() && group.isActive;
  const refetchInterval = useLivePollInterval(60_000);
  const overview = useGetPhotoOverview(group.id, { query: { enabled, refetchInterval } });
  const now = useNow(30_000);
  const challenge = enabled ? overview.data?.current : null;
  if (!challenge) return null;

  const waitingForMe = isPhotoOpen(challenge, now) && !challenge.mySubmission;
  if (waitingForMe !== (placement === 'top')) return null;
  if (waitingForMe) return <AddCard challenge={challenge} now={now} />;
  return challenge.status === 'CLOSED' ? <ResultCard challenge={challenge} /> : <SentCard challenge={challenge} now={now} />;
}

type CardProps = { challenge: PhotoChallenge; now: number };

function useTimeLeft(challenge: PhotoChallenge, now: number): string {
  const { t } = useTranslation();
  return isPhotoOpen(challenge, now) ? t('photo.timeLeft', timeUntil(challenge.closesAt, now)) : t('photo.closing');
}

/** OPEN, my photo is missing: the loud one. */
function AddCard({ challenge, now }: CardProps) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const stops = [colors.pink, colors.sun];
  const fg = onGradient(stops);
  const progress = t('photo.progress', { sent: challenge.submissionsCount, total: challenge.memberCount });
  const left = useTimeLeft(challenge, now);

  return (
    <Pulse active scaleTo={1.02}>
      <PressableScale
        scaleTo={0.98}
        accessibilityRole="button"
        accessibilityLabel={`${t('photo.title')}. ${challenge.prompt}. ${left}. ${progress}. ${t('photo.card.add')}`}
        onPress={() => openPhotoChallenge(challenge.groupId, challenge.id)}
        style={[
          styles.card,
          {
            backgroundColor: colors.pink,
            backgroundImage: linearGradient(stops, 120),
            borderColor: colors.pink,
            borderRadius: radii.card,
            boxShadow: shadows.glow(colors.pink),
          },
        ]}
      >
        <View style={styles.row}>
          <IconTile icon={Camera} size={52} background={alpha(fg, 0.18)} color={fg} />
          <View style={styles.texts}>
            <AppText variant="label" style={{ color: fg }}>
              {t('photo.card.kicker')}
            </AppText>
            <AppText variant="heading" numberOfLines={3} style={{ color: fg }}>
              {challenge.prompt}
            </AppText>
          </View>
        </View>
        <View style={styles.row}>
          <AppText variant="label" numberOfLines={2} style={[styles.flex, { color: fg }]}>
            {`${left} · ${progress}`}
          </AppText>
          <View style={[styles.cta, { backgroundColor: colors.surface, borderRadius: radii.pill }]}>
            <AppText variant="label" color="text">
              {t('photo.card.add')}
            </AppText>
          </View>
        </View>
      </PressableScale>
    </Pulse>
  );
}

/** OPEN, my photo is in: my thumbnail + "Vote" (not voted yet and there is something to vote for) / "See photos". */
function SentCard({ challenge, now }: CardProps) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const progress = t('photo.progress', { sent: challenge.submissionsCount, total: challenge.memberCount });
  const left = useTimeLeft(challenge, now);
  const shouldVote = challenge.canVote && !challenge.myVote && challenge.submissionsCount > 1;
  const cta = shouldVote ? t('photo.card.vote') : t('photo.card.see');

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${t('photo.title')}. ${challenge.prompt}. ${progress}. ${left}. ${cta}`}
      onPress={() => openPhotoChallenge(challenge.groupId, challenge.id)}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: shouldVote ? colors.pink : colors.border,
          borderRadius: radii.card,
          boxShadow: shadows.card,
        },
      ]}
    >
      <View style={styles.row}>
        {challenge.mySubmission ? (
          <Image
            source={{ uri: challenge.mySubmission.imageUrl }}
            style={[styles.thumb, { backgroundColor: colors.surfaceAlt, borderRadius: radii.input }]}
            contentFit="cover"
            transition={150}
            accessibilityLabel={t('photo.yoursLabel')}
          />
        ) : (
          <IconTile icon={Camera} hue="pink" size={THUMB} />
        )}
        <View style={styles.texts}>
          <AppText variant="label" color="pinkText">
            {t('photo.title')}
          </AppText>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {challenge.prompt}
          </AppText>
          <AppText variant="caption">{`${progress} · ${left}`}</AppText>
        </View>
        <View style={[styles.cta, { backgroundColor: shouldVote ? colors.pinkSoft : colors.surfaceAlt, borderRadius: radii.pill }]}>
          <AppText variant="label" color={shouldVote ? 'pinkText' : 'text'}>
            {cta}
          </AppText>
        </View>
      </View>
    </PressableScale>
  );
}

/** CLOSED within the last days: the winner (thumbnail + name), or "no winner this time". */
function ResultCard({ challenge }: { challenge: PhotoChallenge }) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const winner = challenge.winner;
  const photo = winner ? challenge.submissions.find((s) => s.id === winner.submissionId) : undefined;
  const title = winner ? t('photo.card.winner', { name: winner.member.nickname }) : t('photo.card.noWinner');

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${t('photo.title')}. ${challenge.prompt}. ${title}. ${t('photo.card.results')}`}
      onPress={() => openPhotoChallenge(challenge.groupId, challenge.id)}
      style={[
        styles.card,
        { backgroundColor: colors.sunSoft, borderColor: colors.sun, borderRadius: radii.card, boxShadow: shadows.card },
      ]}
    >
      <View style={styles.row}>
        {photo ? (
          <Image
            source={{ uri: photo.imageUrl }}
            style={[styles.thumb, { backgroundColor: colors.surfaceAlt, borderRadius: radii.input }]}
            contentFit="cover"
            transition={150}
            accessibilityLabel={t('photo.photoBy', { name: photo.member.nickname })}
          />
        ) : (
          <IconTile icon={winner ? Trophy : Camera} hue="sun" tone="solid" size={THUMB} />
        )}
        <View style={styles.texts}>
          <AppText variant="label" color="sunText">
            {t('photo.card.closedKicker')}
          </AppText>
          <AppText variant="bodyStrong" numberOfLines={2}>
            {title}
          </AppText>
          <AppText variant="caption" color="text" numberOfLines={1}>
            {challenge.prompt}
          </AppText>
        </View>
        <Icon icon={ChevronRight} size={22} color={colors.sunText} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 16,
    borderWidth: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  flex: {
    flex: 1,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
  },
  cta: {
    minWidth: 72,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
});
