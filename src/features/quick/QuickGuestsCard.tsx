import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Globe, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import type { QuickGameState } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { ToggleRow } from '@/components/ToggleRow';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useTheme } from '@/theme';

import { isQuickActive, useQuickGuestsEnabled } from './quick';
import { QuickTvLink } from './QuickTvLink';
import type { QuickGuestControls } from './useQuickGuests';

type Props = {
  game: QuickGameState;
  guests: QuickGuestControls;
  /** Inside a sheet: no card chrome around the content. */
  bare?: boolean;
};

/**
 * "Invite guests" (PLAN §3.12). Host (`canControl`): switch → join link (copy / share) + QR; guests play in the
 * browser, up to `limits.quickMaxGuests`. Everyone else only sees that guests are allowed. Hidden when the
 * `quickGuests` flag is off or the game is over.
 */
export function QuickGuestsCard({ game, guests, bare = false }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const { limits } = useAppConfig();
  const enabled = useQuickGuestsEnabled();
  const [copied, setCopied] = useState(false);

  if (!isQuickActive(game)) return null;
  const on = game.guestsEnabled === true;

  if (!game.canControl) {
    if (!on) return null;
    return (
      <Card tone="skySoft" borderTone="sky" style={styles.row}>
        <IconTile icon={Globe} hue="sky" tone="solid" size={40} />
        <View style={styles.texts}>
          <AppText variant="bodyStrong">{t('quick.guests.allowed')}</AppText>
          <AppText variant="caption">{t('quick.guests.allowedBody')}</AppText>
        </View>
      </Card>
    );
  }
  // The host can still close an open link after the flag was turned off remotely.
  if (!enabled && !on) return null;

  const joinUrl = on ? (game.joinUrl ?? null) : null;
  const guestCount = game.guestIds?.length ?? 0;
  const max = limits?.quickMaxGuests;

  const copy = async () => {
    if (!joinUrl) return;
    await Clipboard.setStringAsync(joinUrl);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const share = async () => {
    if (!joinUrl) return;
    try {
      await Share.share({ message: t('quick.guests.shareMessage', { url: joinUrl }) });
    } catch (err) {
      console.warn('[share] failed', err);
    }
  };

  const content = (
    <>
      <View style={styles.row}>
        <IconTile icon={UserPlus} hue="sky" size={40} />
        <AppText variant="heading" style={styles.texts}>
          {t('quick.guests.title')}
        </AppText>
      </View>
      <ToggleRow
        label={t('quick.guests.toggle')}
        hint={t('quick.guests.toggleHint')}
        value={guests.pendingValue ?? on}
        disabled={guests.toggling}
        onValueChange={guests.setEnabled}
      />
      {guests.unavailable && !on ? (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.notice, { backgroundColor: colors.sunSoft, borderRadius: radii.input }]}
        >
          <AppText variant="bodyStrong" color="sunText">
            {t('quick.guests.adultPack')}
          </AppText>
        </View>
      ) : null}
      {joinUrl ? (
        <>
          {/* Always dark modules on white: inverted QR codes fail on some scanners. */}
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('quick.guests.qrLabel')}
            style={[styles.qr, { backgroundColor: colors.onDark, borderRadius: radii.input }]}
          >
            <QRCode value={joinUrl} size={168} color={colors.onLight} backgroundColor={colors.onDark} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('quick.guests.linkLabel')}: ${joinUrl}`}
            accessibilityHint={t('invite.copyHint')}
            onPress={() => void copy()}
            style={[styles.link, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radii.input }]}
          >
            <AppText variant="bodyStrong" numberOfLines={1} style={styles.texts}>
              {joinUrl}
            </AppText>
            <AppText variant="label" color="highlight">
              {copied ? t('common.copied') : t('common.copy')}
            </AppText>
          </Pressable>
          <PillButton variant="primary" label={t('quick.guests.share')} onPress={() => void share()} />
          {max !== undefined ? (
            <AppText variant="label" color="primaryText" center accessibilityLiveRegion="polite">
              {t('quick.guests.joined', { joined: guestCount, max })}
            </AppText>
          ) : null}
        </>
      ) : null}
      <AppText variant="caption" center={!!joinUrl}>
        {max !== undefined ? t('quick.guests.note', { count: max }) : t('quick.guests.noteNoLimit')}
      </AppText>
      {/* Big screen (PLAN §3.17): only when the backend hands out a screen link (guests on + tvScreen flag). */}
      {on && game.screenUrl ? <QuickTvLink url={game.screenUrl} /> : null}
    </>
  );

  return bare ? <View style={styles.bare}>{content}</View> : <Card>{content}</Card>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  texts: {
    flex: 1,
  },
  bare: {
    gap: 12,
  },
  notice: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  qr: {
    alignSelf: 'center',
    padding: 14,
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
