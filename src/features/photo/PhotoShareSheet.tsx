import { Image } from 'expo-image';
import { Crown } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { PhotoChallenge } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { useTheme } from '@/theme';

import { tileAspect } from './photo';

type Props = {
  visible: boolean;
  onClose: () => void;
  challenge: PhotoChallenge;
  groupName: string;
};

/** Preview of the share card (winning photo + prompt + winner's name + Spillit wordmark) → image to the share sheet. */
export function PhotoShareSheet({ visible, onClose, challenge, groupName }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const cardRef = useRef<ShareTarget>(null);
  const { share, sharing } = useShareImage();
  const [loaded, setLoaded] = useState(false);
  const winner = challenge.winner;
  const photo = winner ? challenge.submissions.find((s) => s.id === winner.submissionId) : undefined;
  if (!winner || !photo) return null;

  return (
    <Sheet visible={visible} onClose={onClose} title={t('photo.share.title')}>
      <ScrollView style={styles.preview}>
        {/* Captured as the image: padded on the app background so the card has a margin. */}
        <View ref={cardRef} collapsable={false} style={[styles.capture, { backgroundColor: colors.bg }]}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.card }]}>
            {groupName ? (
              <AppText variant="label" numberOfLines={1}>
                {groupName}
              </AppText>
            ) : null}
            <AppText variant="title">{challenge.prompt}</AppText>
            <View style={[styles.photo, { aspectRatio: tileAspect(photo), backgroundColor: colors.surfaceAlt, borderRadius: radii.input }]}>
              <Image
                source={{ uri: photo.imageUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                accessibilityLabel={t('photo.photoBy', { name: winner.member.nickname })}
                onLoad={() => setLoaded(true)}
              />
            </View>
            <View style={styles.footer}>
              <Chip label={winner.member.nickname} hue="sun" tone="solid" size="md" icon={Crown} style={styles.winner} />
              <ShareWordmark color={colors.highlight} />
            </View>
          </View>
        </View>
      </ScrollView>
      <PillButton
        label={t('share.cta')}
        loading={sharing}
        disabled={!loaded}
        onPress={() => void share(cardRef, t('photo.share.title'))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    maxHeight: 460,
  },
  capture: {
    padding: 12,
  },
  card: {
    padding: 16,
    gap: 12,
    borderWidth: 1,
  },
  photo: {
    width: '100%',
    overflow: 'hidden',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  winner: {
    flexShrink: 1,
    alignSelf: 'center',
  },
});
