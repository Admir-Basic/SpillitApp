import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Tv } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { useTheme } from '@/theme';

/**
 * "Show on a TV" (PLAN §3.17) for the quick game host: the big-screen link (`QuickGameState.screenUrl`) with copy and
 * system share. The caller renders it only when `screenUrl` is non-null (guests on + `features.tvScreen`).
 */
export function QuickTvLink({ url }: { url: string }) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await Clipboard.setStringAsync(url);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const share = async () => {
    try {
      await Share.share({ message: t('tv.shareMessage', { url }) });
    } catch (err) {
      console.warn('[share] failed', err);
    }
  };

  return (
    <View style={[styles.box, { borderColor: colors.border, borderRadius: radii.card }]}>
      <View style={styles.row}>
        <IconTile icon={Tv} hue="primary" size={40} />
        <View style={styles.flex}>
          <AppText variant="heading">{t('tv.title')}</AppText>
          <AppText variant="caption">{t('tv.hint')}</AppText>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('tv.linkLabel')}: ${url}`}
        accessibilityHint={t('invite.copyHint')}
        onPress={() => void copy()}
        style={[styles.link, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radii.input }]}
      >
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
          {url}
        </AppText>
        <AppText variant="label" color="highlight">
          {copied ? t('common.copied') : t('common.copy')}
        </AppText>
      </Pressable>
      <PillButton variant="soft" label={t('tv.share')} onPress={() => void share()} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
  },
});
