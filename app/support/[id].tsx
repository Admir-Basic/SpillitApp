import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { CircleCheck, Hourglass, Lock, MessageSquareText } from 'lucide-react-native';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, KeyboardAvoidingView, StyleSheet, View } from 'react-native';

import { getErrorCode } from '@/api/errors';
import {
  getGetMyTicketQueryKey,
  getListMyTicketsQueryKey,
  useGetMyTicket,
  useMarkTicketRead,
  useReplyToTicket,
} from '@/api/generated/endpoints/support/support';
import type { SupportMessage, SupportTicketDetail, SupportTicketStatus } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Icon, type IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { setViewingSupportTicket } from '@/features/push/push';
import { useLivePollInterval } from '@/features/realtime/hooks';
import { SupportBubble } from '@/features/support/SupportBubble';
import { SupportComposer } from '@/features/support/SupportComposer';
import { CATEGORY_VISUALS, formatDateTime, STATUS_CHIP } from '@/features/support/supportVisuals';
import { useAlertError } from '@/hooks/useAlertError';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { type ColorToken, useTheme } from '@/theme';

const POLL_MS = 30_000;

const BANNER: Record<SupportTicketStatus, { icon: IconComponent; bg: ColorToken; fg: ColorToken }> = {
  OPEN: { icon: Hourglass, bg: 'sunSoft', fg: 'sunText' },
  PENDING_USER: { icon: MessageSquareText, bg: 'pinkSoft', fg: 'pinkText' },
  RESOLVED: { icon: CircleCheck, bg: 'skySoft', fg: 'skyText' },
  CLOSED: { icon: Lock, bg: 'surfaceAlt', fg: 'textMuted' },
};

type Row = { message: SupportMessage; showAuthor: boolean };

/** Chronological rows (support avatar on the first of a run), newest first for the inverted list. */
function toRows(messages: SupportMessage[]): Row[] {
  const rows = messages.map((message, i) => {
    const prev = messages[i - 1];
    return { message, showAuthor: message.authorType === 'ADMIN' && prev?.authorType !== 'ADMIN' };
  });
  return rows.reverse();
}

/**
 * Support thread (PLAN.md §4.11, §10.6): chat bubbles (mine vs "Spillit support"), status banner,
 * composer (disabled when CLOSED; replying to a RESOLVED ticket reopens it). Replies arrive via
 * `support:reply` (socket) / push; they're marked read while this screen is open.
 */
export default function SupportThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ticketId = id ?? '';
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const headerHeight = useHeaderHeight();
  const queryClient = useQueryClient();
  const alertError = useAlertError();
  const focused = useIsFocused();
  const pollMs = useLivePollInterval(POLL_MS);

  const detailKey = getGetMyTicketQueryKey(ticketId);
  const detail = useGetMyTicket(ticketId, { query: { enabled: !!id, refetchInterval: pollMs } });
  useRefreshOnFocus(detail.refetch);

  // Reply pushes for this ticket don't show a banner while it's open.
  useFocusEffect(
    useCallback(() => {
      if (!ticketId) return undefined;
      setViewingSupportTicket(ticketId);
      return () => setViewingSupportTicket(null);
    }, [ticketId]),
  );

  // Mark support replies read on open and whenever a new one arrives (once per newest unread message).
  const { mutate: markRead } = useMarkTicketRead({
    mutation: {
      onSuccess: () => {
        const now = new Date().toISOString();
        queryClient.setQueryData<SupportTicketDetail>(getGetMyTicketQueryKey(ticketId), (old) =>
          old
            ? {
                ...old,
                ticket: { ...old.ticket, unreadCount: 0 },
                messages: old.messages.map((m) => (m.authorType !== 'USER' && !m.readAt ? { ...m, readAt: now } : m)),
              }
            : old,
        );
        void queryClient.invalidateQueries({ queryKey: getListMyTicketsQueryKey() });
      },
    },
  });
  const messages = detail.data?.messages ?? [];
  const lastUnread = messages.filter((m) => m.authorType !== 'USER' && !m.readAt).at(-1)?.id;
  const unreadKey = lastUnread ?? ((detail.data?.ticket.unreadCount ?? 0) > 0 ? 'count' : null);
  const markedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!focused || !ticketId || !unreadKey || markedKey.current === unreadKey) return;
    markedKey.current = unreadKey;
    markRead({ ticketId });
  }, [focused, ticketId, unreadKey, markRead]);

  const reply = useReplyToTicket();
  const send = async (text: string): Promise<boolean> => {
    try {
      const message = await reply.mutateAsync({ ticketId, data: { text } });
      queryClient.setQueryData<SupportTicketDetail>(detailKey, (old) =>
        old && !old.messages.some((m) => m.id === message.id) ? { ...old, messages: [...old.messages, message] } : old,
      );
      // Status may change (RESOLVED / PENDING_USER → OPEN).
      void queryClient.invalidateQueries({ queryKey: detailKey });
      void queryClient.invalidateQueries({ queryKey: getListMyTicketsQueryKey() });
      return true;
    } catch (err) {
      if (getErrorCode(err) === 'INVALID_STATE') {
        Alert.alert(t('errors.title'), t('support.thread.closedError'));
        void queryClient.invalidateQueries({ queryKey: detailKey });
      } else {
        alertError(err);
      }
      return false;
    }
  };

  if (detail.isPending) return <LoadingView />;
  if (detail.isError || !detail.data) {
    return <ErrorView error={detail.error} onRetry={() => void detail.refetch()} />;
  }

  const { ticket } = detail.data;
  const visual = CATEGORY_VISUALS[ticket.category];
  const chip = STATUS_CHIP[ticket.status];
  const banner = BANNER[ticket.status];
  const closed = ticket.status === 'CLOSED';

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('support.thread.title') }} />
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
        <FlatList
          inverted
          data={toRows(messages)}
          keyExtractor={(row) => row.message.id}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          // Inverted: the footer renders at the top — ticket summary above the first message.
          ListFooterComponent={
            <View style={[styles.summary, { borderBottomColor: colors.border }]}>
              <IconTile icon={visual.icon} hue={visual.hue} size={44} />
              <View style={styles.flex}>
                <AppText variant="heading">{ticket.subject}</AppText>
                <AppText variant="caption">
                  {t(`support.categories.${ticket.category}`)} ·{' '}
                  {t('support.thread.opened', { date: formatDateTime(ticket.createdAt, i18n.language) })}
                </AppText>
                <Chip label={t(`support.status.${ticket.status}`)} hue={chip.hue} tone={chip.tone} style={styles.chip} />
              </View>
            </View>
          }
          renderItem={({ item }) => <SupportBubble message={item.message} showAuthor={item.showAuthor} />}
        />

        <View style={[styles.banner, { backgroundColor: colors[banner.bg] }]}>
          <Icon icon={banner.icon} size={18} color={colors[banner.fg]} />
          <AppText variant="caption" color="text" style={styles.flex}>
            {t(`support.thread.banner.${ticket.status}`)}
          </AppText>
          {closed ? (
            <PillButton size="sm" variant="soft" label={t('support.newTicket')} onPress={() => router.push('/support/new')} />
          ) : null}
        </View>
        <SupportComposer disabled={closed} sending={reply.isPending} onSend={send} />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  summary: {
    flexDirection: 'row',
    gap: 12,
    paddingBottom: 14,
    marginBottom: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chip: {
    marginTop: 6,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
