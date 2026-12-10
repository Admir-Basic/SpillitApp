import { Image } from 'expo-image';
import { type RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import type { ShareTarget } from '@/features/share/shareImage';
import { useTheme } from '@/theme';

import type { PickedPhoto } from './pickPhoto';

type Props = {
  /** null = hidden. */
  photo: PickedPhoto | null;
  prompt: string;
  /** The user already has a photo in this challenge — sending replaces it (and clears its votes). */
  replacing: boolean;
  uploading: boolean;
  /** Translated error of the last attempt. */
  error: string | null;
  /** The framed picture: captured as a JPEG when the picked file is in a format the backend doesn't take. */
  frameRef: RefObject<ShareTarget | null>;
  onConfirm: () => void;
  onPickAgain: () => void;
  onClose: () => void;
};

/** Sheet side padding (see `Sheet`). */
const SHEET_PADDING = 20;
/** Share of the screen height the picture may take, so the buttons stay visible on small phones. */
const MAX_HEIGHT_RATIO = 0.42;

/** "This one?" — the picked photo with the prompt, then Send (upload state) or pick another. */
export function PhotoPreviewSheet({ photo, prompt, replacing, uploading, error, frameRef, onConfirm, onPickAgain, onClose }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const window = useWindowDimensions();
  const [loadedUri, setLoadedUri] = useState<string | null>(null);

  const maxWidth = window.width - SHEET_PADDING * 2;
  const maxHeight = window.height * MAX_HEIGHT_RATIO;
  const w = photo && photo.width > 0 ? photo.width : 1;
  const h = photo && photo.height > 0 ? photo.height : 1;
  const scale = Math.min(maxWidth / w, maxHeight / h);
  // A photo that has to be re-encoded is captured from the screen, so it must be drawn before it can be sent.
  const ready = !photo || photo.uploadable || loadedUri === photo.uri;

  return (
    <Sheet visible={photo !== null} onClose={uploading ? () => undefined : onClose} title={t('photo.preview.title')}>
      <AppText variant="caption">{prompt}</AppText>
      {photo ? (
        <View style={styles.center}>
          <View
            ref={frameRef}
            collapsable={false}
            style={[
              styles.frame,
              { width: Math.round(w * scale), height: Math.round(h * scale), backgroundColor: colors.surfaceAlt },
              // Square corners when this view itself becomes the uploaded JPEG.
              { borderRadius: photo.uploadable ? radii.input : 0 },
            ]}
          >
            <Image
              source={{ uri: photo.uri }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessibilityLabel={t('photo.preview.imageLabel')}
              onLoad={() => setLoadedUri(photo.uri)}
            />
          </View>
        </View>
      ) : null}
      {uploading ? (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={colors.highlight} />
          <AppText variant="bodyStrong">{t('photo.preview.uploading')}</AppText>
        </View>
      ) : error ? (
        <AppText color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : replacing ? (
        <AppText variant="caption">{t('photo.preview.replaceNote')}</AppText>
      ) : null}
      <PillButton
        label={replacing ? t('photo.preview.confirmReplace') : t('photo.preview.confirm')}
        loading={uploading}
        disabled={!ready}
        onPress={onConfirm}
      />
      <PillButton variant="ghost" label={t('photo.preview.pickAgain')} disabled={uploading} onPress={onPickAgain} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
  },
  frame: {
    overflow: 'hidden',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
