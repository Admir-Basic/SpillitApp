import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import { useTheme } from '@/theme';

type Props = {
  groupName: string;
  inviteUrl: string;
  shortId: string;
  showQr?: boolean;
};

export async function shareInvite(t: TFunction, groupName: string, inviteUrl: string) {
  try {
    await Share.share({ message: t('invite.shareMessage', { name: groupName, url: inviteUrl }) });
  } catch (err) {
    console.warn('[share] failed', err);
  }
}

/** Invite link + QR + group code (PLAN.md §4.3 step 5, §4.4, §4.7). */
export function InviteBlock({ groupName, inviteUrl, shortId, showQr = true }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);

  const copy = async (what: 'link' | 'code') => {
    await Clipboard.setStringAsync(what === 'link' ? inviteUrl : shortId);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };

  return (
    <Card style={styles.card}>
      <AppText variant="heading">{t('invite.title')}</AppText>
      {showQr ? (
        // Always dark modules on white: inverted QR codes fail on some scanners.
        <View style={[styles.qr, { backgroundColor: colors.onDark, borderRadius: radii.input }]}>
          <QRCode value={inviteUrl} size={168} color={colors.onLight} backgroundColor={colors.onDark} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('invite.copyHint')}
        onPress={() => void copy('link')}
        style={[styles.row, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radii.input }]}
      >
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
          {inviteUrl}
        </AppText>
        <AppText variant="label" color="highlight">
          {copied === 'link' ? t('common.copied') : t('common.copy')}
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('invite.copyHint')}
        onPress={() => void copy('code')}
        style={[styles.row, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radii.input }]}
      >
        <View style={styles.flex}>
          <AppText variant="label">{t('invite.groupCode')}</AppText>
          <AppText variant="heading">{shortId}</AppText>
        </View>
        <AppText variant="label" color="highlight">
          {copied === 'code' ? t('common.copied') : t('common.copy')}
        </AppText>
      </Pressable>
      <PillButton label={t('invite.share')} onPress={() => void shareInvite(t, groupName, inviteUrl)} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  qr: {
    alignSelf: 'center',
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
  },
  flex: {
    flex: 1,
  },
});
