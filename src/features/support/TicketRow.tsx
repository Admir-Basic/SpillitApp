import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { SupportTicket } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { IconTile } from '@/components/IconTile';
import { PressableScale } from '@/components/PressableScale';
import { useRelativeTime } from '@/lib/time';
import { useTheme } from '@/theme';

import { CATEGORY_VISUALS, STATUS_CHIP } from './supportVisuals';
import { UnreadBadge } from './UnreadBadge';

type Props = {
  ticket: SupportTicket;
  now: number;
  onPress: () => void;
};

/** One ticket in "My tickets": category tile, subject, status, last message preview, unread badge. */
export function TicketRow({ ticket, now, onPress }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const relative = useRelativeTime();
  const visual = CATEGORY_VISUALS[ticket.category];
  const chip = STATUS_CHIP[ticket.status];
  const unread = ticket.unreadCount > 0;
  const last = ticket.lastMessage;
  const preview = last
    ? last.authorType === 'USER'
      ? t('support.list.lastFromYou', { text: last.text })
      : last.authorType === 'ADMIN'
        ? t('support.list.lastFromSupport', { text: last.text })
        : last.text
    : null;

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: unread ? colors.pink : colors.border,
          borderRadius: radii.card,
          boxShadow: shadows.card,
        },
      ]}
    >
      <IconTile icon={visual.icon} hue={visual.hue} size={44} />
      <View style={styles.body}>
        <View style={styles.top}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
            {ticket.subject}
          </AppText>
          <AppText variant="caption">{relative(ticket.lastMessageAt, now)}</AppText>
        </View>
        {preview ? (
          <AppText variant="caption" color={unread ? 'text' : 'textMuted'} numberOfLines={2}>
            {preview}
          </AppText>
        ) : null}
        <View style={styles.bottom}>
          <Chip label={t(`support.status.${ticket.status}`)} hue={chip.hue} tone={chip.tone} />
          <AppText variant="caption" numberOfLines={1} style={styles.flex}>
            {t(`support.categories.${ticket.category}`)}
          </AppText>
          <UnreadBadge count={ticket.unreadCount} label={t('support.list.unread', { count: ticket.unreadCount })} />
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 14,
    padding: 16,
    borderWidth: 1,
  },
  body: {
    flex: 1,
    gap: 6,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
});
