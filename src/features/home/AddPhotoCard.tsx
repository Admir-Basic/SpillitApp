import { ImagePlus, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { useAvatarEditor } from '@/features/settings/useAvatarEditor';
import { readSecure, storageKeys, writeSecure } from '@/lib/secureStorage';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme';

/**
 * Home nudge for users without a profile photo (they're a plain initial in every result).
 * "Not now" hides it for good on this device.
 */
export function AddPhotoCard() {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const hasPhoto = useSessionStore((s) => !!s.user?.avatarUrl);
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const editor = useAvatarEditor();

  useEffect(() => {
    void readSecure(storageKeys.avatarNudgeDismissed).then((v) => setDismissed(v === '1'));
  }, []);

  const dismiss = () => {
    setDismissed(true);
    void writeSecure(storageKeys.avatarNudgeDismissed, '1');
  };

  const visible = !hasPhoto && dismissed === false;

  // No `exiting` animation here: on Android an exiting view inside the Home ScrollView could get stuck as an
  // empty sky-blue card behind the first group card. The sheet stays outside the card so it survives the card going away.
  return (
    <>
      {editor.sheet}
      {visible ? (
        <Animated.View
          entering={FadeIn}
          style={[styles.card, { backgroundColor: colors.skySoft, borderColor: colors.sky, borderRadius: radii.card }]}
        >
          <IconTile icon={ImagePlus} hue="sky" tone="solid" size={52} />
          <View style={styles.texts}>
            <AppText variant="bodyStrong">{t('avatar.nudgeTitle')}</AppText>
            <AppText variant="caption" color="textMuted">
              {t('avatar.nudgeBody')}
            </AppText>
            <View style={styles.actions}>
              <PillButton size="sm" label={t('avatar.nudgeAction')} loading={editor.busy} onPress={editor.open} />
            </View>
          </View>
          <IconButton icon={X} label={t('avatar.nudgeDismiss')} onPress={dismiss} />
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, padding: 16, borderWidth: 1 },
  texts: { flex: 1, gap: 4 },
  actions: { flexDirection: 'row', marginTop: 8 },
});
