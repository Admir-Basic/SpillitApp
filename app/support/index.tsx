import { router, Stack } from 'expo-router';
import { MessageCircleQuestionMark } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useListMyTickets } from '@/api/generated/endpoints/support/support';
import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { TicketRow } from '@/features/support/TicketRow';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { listEntering } from '@/lib/motion';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

/** "My tickets" (PLAN.md §4.11): support conversations, newest activity first; replies arrive via socket + push. */
export default function SupportTicketsScreen() {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const tickets = useListMyTickets();
  const now = useNow(60_000);
  useRefreshOnFocus(tickets.refetch);

  const items = tickets.data?.items ?? [];
  const newTicket = () => router.push('/support/new');

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: t('support.title') }} />
      {tickets.isPending ? (
        <LoadingView />
      ) : tickets.isError && items.length === 0 ? (
        <ErrorView error={tickets.error} onRetry={() => void tickets.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={tickets.isRefetching}
              onRefresh={() => void tickets.refetch()}
              tintColor={colors.highlight}
              colors={[colors.primary]}
            />
          }
        >
          {items.length === 0 ? (
            <View
              style={[
                styles.empty,
                { backgroundColor: colors.skySoft, borderColor: colors.sky, borderRadius: radii.card },
              ]}
            >
              <IconTile icon={MessageCircleQuestionMark} hue="sky" tone="solid" size={80} />
              <AppText variant="title" center>
                {t('support.list.emptyTitle')}
              </AppText>
              <AppText center>{t('support.list.emptyBody')}</AppText>
            </View>
          ) : (
            <View style={styles.list}>
              {items.map((ticket, i) => (
                <Animated.View key={ticket.id} entering={listEntering(i)}>
                  <TicketRow
                    ticket={ticket}
                    now={now}
                    onPress={() => router.push({ pathname: '/support/[id]', params: { id: ticket.id } })}
                  />
                </Animated.View>
              ))}
            </View>
          )}
          <View style={styles.actions}>
            <PillButton label={t('support.newTicket')} onPress={newTicket} />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: 20,
    gap: 20,
  },
  list: {
    gap: 12,
  },
  empty: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 24,
    borderWidth: 1,
  },
  actions: {
    marginTop: 'auto',
  },
});
