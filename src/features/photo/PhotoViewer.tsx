import { Image } from 'expo-image';
import { Flag, Heart, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PhotoSubmission } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { PillButton } from '@/components/PillButton';
import { useTheme } from '@/theme';

type Props = {
  visible: boolean;
  photos: PhotoSubmission[];
  /** Photo to start on (kept by the parent while the viewer fades out). */
  startId: string | null;
  /** The challenge still takes votes / changes. */
  open: boolean;
  canVote: boolean;
  myVote: string | null;
  votingId: string | null;
  onVote: (submissionId: string) => void;
  onReport: (submission: PhotoSubmission) => void;
  onReplace: () => void;
  onDelete: () => void;
  onClose: () => void;
};

/**
 * Full-screen photo viewer: swipe left / right between the photos, vote for someone else's photo, replace / delete my
 * own, report (flag). The photo sits on the dark ink in both themes; the action panel is a normal themed surface.
 */
export function PhotoViewer({ visible, onClose, ...rest }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
      presentationStyle="fullScreen"
    >
      <ViewerContent onClose={onClose} {...rest} />
    </Modal>
  );
}

/** Mounted each time the viewer opens, so the start index is read once. */
function ViewerContent({
  photos,
  startId,
  open,
  canVote,
  myVote,
  votingId,
  onVote,
  onReport,
  onReplace,
  onDelete,
  onClose,
}: Omit<Props, 'visible'>) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [height, setHeight] = useState(0);
  const [startIndex] = useState(() => Math.max(0, photos.findIndex((p) => p.id === startId)));
  const [index, setIndex] = useState(startIndex);
  const current = photos[Math.min(index, photos.length - 1)];
  const backdrop = colors.onLight;
  const onBackdrop = colors.onDark;

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.min(Math.max(0, next), Math.max(0, photos.length - 1)));
  };

  return (
    <View style={[styles.root, { backgroundColor: backdrop }]}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <IconButton icon={X} label={t('common.close')} onPress={onClose} />
        {photos.length > 1 ? (
          <AppText variant="label" style={{ color: onBackdrop }} accessibilityLiveRegion="polite">
            {t('photo.viewer.counter', { current: Math.min(index, photos.length - 1) + 1, total: photos.length })}
          </AppText>
        ) : null}
        {current && !current.isMine ? (
          <IconButton icon={Flag} label={t('photo.viewer.report')} onPress={() => onReport(current)} />
        ) : (
          <View style={styles.spacer} />
        )}
      </View>

      <View style={styles.pager} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {height > 0 ? (
          <FlatList
            data={photos}
            keyExtractor={(p) => p.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={startIndex}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            onMomentumScrollEnd={onScrollEnd}
            initialNumToRender={1}
            windowSize={3}
            renderItem={({ item }) => (
              <View style={{ width, height }}>
                <Image
                  source={{ uri: item.imageUrl }}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                  transition={150}
                  accessibilityLabel={item.isMine ? t('photo.yoursLabel') : t('photo.photoBy', { name: item.member.nickname })}
                />
              </View>
            )}
          />
        ) : null}
      </View>

      {current ? (
        <View
          style={[
            styles.panel,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radii.card,
              borderTopRightRadius: radii.card,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          <View style={styles.who}>
            <Avatar uri={current.member.avatarUrl} name={current.member.nickname} size={36} ring="surface" />
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
              {current.member.nickname}
            </AppText>
            {current.isMine ? <Chip label={t('photo.yours')} hue="sky" tone="solid" /> : null}
            {current.isWinner ? <Chip label={t('photo.winnerTag')} hue="sun" tone="solid" /> : null}
            {current.votes !== null ? (
              <View style={styles.votes}>
                <Icon icon={Heart} size={16} color={colors.pinkText} />
                <AppText variant="bodyStrong">{t('photo.votes', { count: current.votes })}</AppText>
              </View>
            ) : null}
          </View>

          {!open ? null : current.isMine ? (
            <View style={styles.actions}>
              <View style={styles.flex}>
                <PillButton size="sm" variant="soft" label={t('photo.viewer.replace')} onPress={onReplace} />
              </View>
              <View style={styles.flex}>
                <PillButton size="sm" variant="danger" label={t('photo.viewer.delete')} onPress={onDelete} />
              </View>
            </View>
          ) : !canVote ? null : myVote === current.id ? (
            <View style={[styles.voted, { backgroundColor: colors.pinkSoft, borderRadius: radii.pill }]}>
              <Icon icon={Heart} size={18} color={colors.pinkText} />
              <AppText variant="bodyStrong" color="pinkText">
                {t('photo.viewer.voted')}
              </AppText>
            </View>
          ) : (
            <PillButton
              label={myVote ? t('photo.viewer.changeVote') : t('photo.viewer.vote')}
              loading={votingId === current.id}
              disabled={votingId !== null && votingId !== current.id}
              onPress={() => onVote(current.id)}
            />
          )}
          {open && !current.isMine && canVote && myVote === current.id ? (
            <AppText variant="caption" center>
              {t('photo.viewer.votedHint')}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  spacer: {
    width: 42,
  },
  pager: {
    flex: 1,
  },
  panel: {
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  who: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  votes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  voted: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
