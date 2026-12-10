import { useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { Camera, ImagePlus, type LucideIcon } from 'lucide-react-native';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { useErrorMessage } from '@/api/errors';
import { useSubmitPhoto } from '@/api/generated/endpoints/photo/photo';
import type { PhotoChallenge } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { Sheet } from '@/components/Sheet';
import { showToast } from '@/components/Toast';
import { CameraPermissionDenied } from '@/features/settings/avatar';
import type { ShareTarget } from '@/features/share/shareImage';
import { useAlertError } from '@/hooks/useAlertError';
import { type Hue, useTheme } from '@/theme';

import { AFTER_SHEET_MS, applyPhotoChallenge, invalidatePhoto, photoErrorCode } from './photo';
import { type PickedPhoto, pickPhotoFromLibrary, takePhotoWithCamera } from './pickPhoto';
import { PhotoPreviewSheet } from './PhotoPreviewSheet';

export type PhotoSource = 'camera' | 'library';

export type PhotoUpload = {
  /** Camera / gallery directly (the two buttons of the "add your photo" panel). */
  pick: (source: PhotoSource) => void;
  /** Sheet with both sources ("Replace photo"). */
  openSourceSheet: () => void;
  /** Picker or upload in progress. */
  busy: boolean;
  /** Render once on the screen. */
  sheets: ReactNode;
};

/**
 * Sending my photo for a challenge (PLAN §3.13): camera / gallery → preview with confirm → `submitPhoto`.
 * The file goes up as an expo-file-system `File` (the global fetch is expo/fetch — see the mobile CLAUDE.md).
 */
export function usePhotoUpload(challenge: PhotoChallenge | undefined): PhotoUpload {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const errorMessage = useErrorMessage();
  const frameRef = useRef<ShareTarget>(null);
  const [sourceSheet, setSourceSheet] = useState(false);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = useSubmitPhoto({
    mutation: {
      onSuccess: (updated) => {
        applyPhotoChallenge(queryClient, updated);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setPicked(null);
        showToast(t('photo.toast.sent'));
      },
      onError: (err) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        if (photoErrorCode(err) === 'PHOTO_CLOSED') {
          // Closed while the photo was being picked: back to the screen, which now shows the results.
          setPicked(null);
          showToast(t('photo.toast.closed'));
          if (challenge) invalidatePhoto(queryClient, challenge.groupId, challenge.id);
          return;
        }
        setError(errorMessage(err));
      },
    },
  });

  const pick = (source: PhotoSource) => {
    if (picking || submit.isPending) return;
    setPicking(true);
    setError(null);
    void (async () => {
      try {
        const photo = source === 'camera' ? await takePhotoWithCamera() : await pickPhotoFromLibrary();
        // iOS: the system picker is still sliding away when the promise resolves — a sheet opened now would be dropped.
        if (photo) setTimeout(() => setPicked(photo), Platform.OS === 'ios' ? AFTER_SHEET_MS : 0);
      } catch (err) {
        if (err instanceof CameraPermissionDenied) {
          Alert.alert(t('photo.cameraDenied.title'), t('photo.cameraDenied.body'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('photo.cameraDenied.openSettings'), onPress: () => void Linking.openSettings() },
          ]);
        } else {
          alertError(err);
        }
      } finally {
        setPicking(false);
      }
    })();
  };

  const pickAfterSheet = (source: PhotoSource) => {
    setSourceSheet(false);
    setPicked(null);
    setTimeout(() => pick(source), AFTER_SHEET_MS);
  };

  const confirm = () => {
    if (!challenge || !picked || submit.isPending || preparing) return;
    setError(null);
    setPreparing(true);
    void (async () => {
      let uri = picked.uri;
      try {
        // HEIC / GIF / anything the backend rejects: the drawn preview is saved as a JPEG and that file is sent.
        if (!picked.uploadable) uri = await captureRef(frameRef, { format: 'jpg', quality: 0.9, result: 'tmpfile' });
      } catch {
        setPreparing(false);
        setError(t('photo.preview.prepareFailed'));
        return;
      }
      setPreparing(false);
      submit.mutate({ id: challenge.groupId, challengeId: challenge.id, data: { file: new File(uri) } });
    })();
  };

  const uploading = preparing || submit.isPending;

  const sheets = (
    <>
      <Sheet visible={sourceSheet} onClose={() => setSourceSheet(false)} title={t('photo.source.title')}>
        <AppText variant="body">{t('photo.source.hint')}</AppText>
        <View style={styles.list}>
          <SourceRow icon={Camera} hue="pink" label={t('photo.source.camera')} onPress={() => pickAfterSheet('camera')} />
          <SourceRow icon={ImagePlus} hue="sky" label={t('photo.source.library')} onPress={() => pickAfterSheet('library')} />
        </View>
      </Sheet>
      <PhotoPreviewSheet
        photo={picked}
        prompt={challenge?.prompt ?? ''}
        replacing={!!challenge?.mySubmission}
        uploading={uploading}
        error={error}
        frameRef={frameRef}
        onConfirm={confirm}
        onPickAgain={() => {
          setPicked(null);
          setError(null);
          setTimeout(() => setSourceSheet(true), AFTER_SHEET_MS);
        }}
        onClose={() => {
          setPicked(null);
          setError(null);
        }}
      />
    </>
  );

  return { pick, openSourceSheet: () => setSourceSheet(true), busy: picking || uploading, sheets };
}

function SourceRow({ icon, hue, label, onPress }: { icon: LucideIcon; hue: Hue; label: string; onPress: () => void }) {
  const { colors, radii } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent', borderRadius: radii.input }]}
    >
      <IconTile icon={icon} hue={hue} size={44} />
      <AppText variant="bodyStrong">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
});
