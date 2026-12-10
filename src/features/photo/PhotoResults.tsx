import { Image } from 'expo-image';
import { CameraOff, Coins, Crown, Heart, ImageOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { PhotoChallenge, PhotoSubmission } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { PressableScale } from '@/components/PressableScale';
import { EmptyView } from '@/components/StateView';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useTheme } from '@/theme';

import { rankSubmissions, tileAspect } from './photo';
import { PhotoGrid } from './PhotoGrid';

type Props = {
  challenge: PhotoChallenge;
  onOpen: (submission: PhotoSubmission) => void;
  onShare: () => void;
};

/** CLOSED: the winner on top (crown, votes, coin reward), then every photo ranked by votes. */
export function PhotoResults({ challenge, onOpen, onShare }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const { config } = useAppConfig();
  const ranked = rankSubmissions(challenge.submissions);
  const winner = challenge.winner;
  const winning = winner ? ranked.find((s) => s.id === winner.submissionId) : undefined;
  const reward = config?.rewards.photoWin;

  if (ranked.length === 0) {
    return <EmptyView compact icon={CameraOff} hue="sun" title={t('photo.results.emptyTitle')} body={t('photo.results.emptyBody')} />;
  }

  return (
    <View style={styles.results}>
      {winner && winning ? (
        <View
          style={[
            styles.winner,
            { backgroundColor: colors.sunSoft, borderColor: colors.sun, borderRadius: radii.card, boxShadow: shadows.glow(colors.sun) },
          ]}
        >
          <View style={styles.row}>
            <IconTile icon={Crown} hue="sun" tone="solid" size={44} />
            <View style={styles.texts}>
              <AppText variant="label" color="sunText">
                {t('photo.results.winnerKicker')}
              </AppText>
              <AppText variant="title" numberOfLines={2}>
                {winning.isMine ? t('photo.results.youWon') : winner.member.nickname}
              </AppText>
            </View>
            <Avatar uri={winner.member.avatarUrl} name={winner.member.nickname} size={44} ring="sun" />
          </View>
          <PressableScale
            scaleTo={0.98}
            accessibilityRole="imagebutton"
            accessibilityLabel={t('photo.photoBy', { name: winner.member.nickname })}
            accessibilityHint={t('photo.openHint')}
            onPress={() => onOpen(winning)}
            style={[styles.photo, { aspectRatio: tileAspect(winning), backgroundColor: colors.surfaceAlt, borderRadius: radii.input }]}
          >
            <Image source={{ uri: winning.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
          </PressableScale>
          <View style={styles.facts}>
            {winning.votes !== null ? (
              <View style={styles.fact}>
                <Icon icon={Heart} size={16} color={colors.pinkText} />
                <AppText variant="bodyStrong">{t('photo.votes', { count: winning.votes })}</AppText>
              </View>
            ) : null}
            {reward ? (
              <View style={styles.fact}>
                <Icon icon={Coins} size={16} color={colors.sunText} />
                <AppText variant="bodyStrong">{t('photo.results.coins', { count: reward })}</AppText>
              </View>
            ) : null}
          </View>
          <PillButton size="sm" variant="primary" label={t('share.cta')} onPress={onShare} />
        </View>
      ) : (
        <View style={[styles.note, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.card }]}>
          <IconTile icon={ImageOff} hue="sky" size={44} />
          <View style={styles.texts}>
            <AppText variant="bodyStrong">{t('photo.results.noWinnerTitle')}</AppText>
            <AppText variant="caption">
              {ranked.length < 2 ? t('photo.results.noWinnerFewPhotos') : t('photo.results.noWinnerNoVotes')}
            </AppText>
          </View>
        </View>
      )}

      <View style={styles.section}>
        <AppText variant="label">{t('photo.results.all', { count: ranked.length })}</AppText>
        <PhotoGrid photos={ranked} myVote={challenge.myVote} ranked={!!winner} onOpen={onOpen} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  results: {
    gap: 20,
  },
  winner: {
    padding: 16,
    gap: 14,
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
  photo: {
    width: '100%',
    overflow: 'hidden',
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderWidth: 1,
  },
  section: {
    gap: 10,
  },
});
