import { Image } from 'expo-image';
import { Check, Crown, Heart, Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { PhotoSubmission } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PressableScale } from '@/components/PressableScale';
import { alpha, useTheme } from '@/theme';

import { splitColumns, tileAspect } from './photo';

const GAP = 10;

type GridProps = {
  photos: PhotoSubmission[];
  /** Submission id I voted for. */
  myVote: string | null;
  /** Closed challenge: show "#2" on every tile (photos come in ranked order). */
  ranked?: boolean;
  onOpen: (submission: PhotoSubmission) => void;
};

/** Two masonry columns; every photo keeps its own shape (clamped so extremes don't break the grid). */
export function PhotoGrid({ photos, myVote, ranked = false, onOpen }: GridProps) {
  const rank = new Map(photos.map((p, i) => [p.id, i + 1]));
  const columns = splitColumns(photos);
  return (
    <View style={styles.grid}>
      {columns.map((column, i) => (
        <View key={i} style={styles.column}>
          {column.map((photo) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              voted={myVote === photo.id}
              rank={ranked ? rank.get(photo.id) : undefined}
              onPress={() => onOpen(photo)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

type TileProps = {
  photo: PhotoSubmission;
  voted: boolean;
  rank?: number;
  onPress: () => void;
};

function PhotoTile({ photo, voted, rank, onPress }: TileProps) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  // Name strip over the photo: always the dark ink with white text, whatever the theme.
  const stripBg = alpha(colors.onLight, 0.62);
  const stripFg = colors.onDark;
  const name = photo.isMine ? t('photo.yours') : photo.member.nickname;
  const label = [
    photo.isMine ? t('photo.yoursLabel') : t('photo.photoBy', { name: photo.member.nickname }),
    rank ? t('photo.rank', { rank }) : null,
    photo.isWinner ? t('photo.winnerTag') : null,
    photo.votes !== null ? t('photo.votes', { count: photo.votes }) : null,
    voted ? t('photo.yourVote') : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <PressableScale
      scaleTo={0.97}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      accessibilityHint={t('photo.openHint')}
      onPress={onPress}
      style={[
        styles.tile,
        {
          aspectRatio: tileAspect(photo),
          backgroundColor: colors.surfaceAlt,
          borderRadius: radii.input,
          borderColor: voted ? colors.pink : photo.isWinner ? colors.sun : colors.border,
          boxShadow: voted ? shadows.glow(colors.pink) : shadows.card,
        },
      ]}
    >
      <Image source={{ uri: photo.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      <View style={styles.badges}>
        {rank ? <Chip label={t('photo.rankShort', { rank })} hue={photo.isWinner ? 'sun' : 'primary'} tone="solid" icon={photo.isWinner ? Crown : undefined} /> : null}
        {voted ? <Chip label={t('photo.yourVote')} hue="pink" tone="solid" icon={Check} /> : null}
      </View>
      <View style={[styles.strip, { backgroundColor: stripBg }]}>
        {photo.isMine ? null : <Avatar uri={photo.member.avatarUrl} name={photo.member.nickname} size={22} ring="surface" />}
        <AppText variant="label" numberOfLines={1} style={[styles.flex, { color: stripFg }]}>
          {name}
        </AppText>
        {photo.votes !== null ? (
          <View style={styles.votes}>
            <Icon icon={Heart} size={13} color={stripFg} strokeWidth={2.6} />
            <AppText variant="label" style={{ color: stripFg }}>
              {photo.votes}
            </AppText>
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

/** Photos I can't see yet (mine is missing): as many locked tiles as photos were sent — no image is ever loaded. */
export function LockedPhotoGrid({ count }: { count: number }) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  if (count <= 0) return null;
  // A calm, repeating rhythm of shapes instead of a wall of equal squares.
  const shapes = Array.from({ length: count }, (_, i) => ({ id: i, width: 1, height: [1.25, 0.9, 1, 1.3][i % 4] ?? 1 }));
  const columns = splitColumns(shapes);
  return (
    <View
      style={styles.grid}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('photo.locked.label', { count })}
    >
      {columns.map((column, i) => (
        <View key={i} style={styles.column}>
          {column.map((shape) => (
            <View
              key={shape.id}
              style={[
                styles.tile,
                styles.locked,
                {
                  aspectRatio: tileAspect(shape),
                  backgroundColor: shape.id % 2 === 0 ? colors.primarySoft : colors.pinkSoft,
                  borderColor: colors.border,
                  borderRadius: radii.input,
                },
              ]}
            >
              <Icon icon={Lock} size={26} color={shape.id % 2 === 0 ? colors.primaryText : colors.pinkText} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    gap: GAP,
  },
  column: {
    flex: 1,
    gap: GAP,
  },
  tile: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 2,
  },
  locked: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badges: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  strip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  flex: {
    flex: 1,
  },
  votes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
});
