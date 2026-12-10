import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Camera, ImagePlus, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { Sheet } from '@/components/Sheet';
import { showToast } from '@/components/Toast';
import { useAlertError } from '@/hooks/useAlertError';
import { useSessionStore } from '@/stores/session';
import { type Hue, useTheme } from '@/theme';
import { CameraPermissionDenied, pickAndUploadAvatar, removeAvatar, takeAndUploadAvatar } from './avatar';

/** Let the sheet's slide-out finish before the picker / camera / alert opens (iOS can't stack modals). */
const AFTER_SHEET_MS = 420;

type Action = 'camera' | 'library' | 'remove';

/**
 * Profile photo editor shared by Settings and the group Info tab: a sheet with
 * "Take a photo" (front camera), "Choose from gallery" and — when there is one — "Remove photo".
 * Returns `open()`, a `busy` flag for the avatar spinner and the `sheet` element to render.
 */
export function useAvatarEditor(): { open: () => void; busy: boolean; sheet: ReactNode } {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const hasPhoto = useSessionStore((s) => !!s.user?.avatarUrl);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = (action: Action) => {
    setVisible(false);
    setTimeout(async () => {
      setBusy(true);
      try {
        const done =
          action === 'camera'
            ? await takeAndUploadAvatar(queryClient)
            : action === 'library'
              ? await pickAndUploadAvatar(queryClient)
              : await removeAvatar(queryClient);
        if (done) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          showToast(action === 'remove' ? t('avatar.removed') : t('avatar.updated'));
        }
      } catch (err) {
        if (err instanceof CameraPermissionDenied) {
          Alert.alert(t('avatar.cameraDeniedTitle'), t('avatar.cameraDeniedBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('avatar.openSettings'), onPress: () => void Linking.openSettings() },
          ]);
        } else {
          alertError(err);
        }
      } finally {
        setBusy(false);
      }
    }, AFTER_SHEET_MS);
  };

  const confirmRemove = () =>
    Alert.alert(t('avatar.removeTitle'), t('avatar.removeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('avatar.remove'), style: 'destructive', onPress: () => run('remove') },
    ]);

  const sheet = (
    <Sheet visible={visible} onClose={() => setVisible(false)} title={t('avatar.title')}>
      <AppText variant="body" style={styles.hint}>
        {t('avatar.hint')}
      </AppText>
      <View style={styles.list}>
        <Row icon={Camera} hue="primary" label={t('avatar.camera')} onPress={() => run('camera')} />
        <Row icon={ImagePlus} hue="sky" label={t('avatar.library')} onPress={() => run('library')} />
        {hasPhoto ? (
          <Row
            icon={Trash2}
            hue="danger"
            label={t('avatar.remove')}
            onPress={() => {
              setVisible(false);
              setTimeout(confirmRemove, AFTER_SHEET_MS);
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );

  return { open: () => setVisible(true), busy, sheet };
}

function Row({ icon, hue, label, onPress }: { icon: LucideIcon; hue: Hue | 'danger'; label: string; onPress: () => void }) {
  const { colors, radii } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent', borderRadius: radii.input }]}
    >
      <IconTile icon={icon} hue={hue} size={44} />
      <AppText variant="bodyStrong" style={hue === 'danger' ? { color: colors.danger } : undefined}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: 4 },
  list: { marginTop: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 6 },
});
