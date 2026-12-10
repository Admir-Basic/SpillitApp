import { router } from 'expo-router';
import { Plus, Settings, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useListMyGroups } from '@/api/generated/endpoints/groups/groups';
import { useListMyTickets } from '@/api/generated/endpoints/support/support';
import { AppText } from '@/components/AppText';
import { Logo } from '@/components/Logo';
import { IconButton } from '@/components/IconButton';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { PressableScale } from '@/components/PressableScale';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { CoinChip } from '@/features/coins/CoinChip';
import { AddPhotoCard } from '@/features/home/AddPhotoCard';
import { GroupCard } from '@/features/home/GroupCard';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { listEntering } from '@/lib/motion';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

/**
 * Home — PLAN.md §4.2.
 * Header: 🪙 coin chip → /coins. TODO(Faza 6): referral banner, group suggestion card.
 * TODO(Faza 6): unread chat count on cards (needs a per-member read marker in the API).
 */
export default function HomeScreen() {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const groups = useListMyGroups();
  const now = useNow(60_000);
  useRefreshOnFocus(groups.refetch);
  // Unread support replies → badge on the settings button (Settings → Support → My tickets).
  const tickets = useListMyTickets({ query: { staleTime: 60_000 } });
  useRefreshOnFocus(tickets.refetch);
  const unreadSupport = tickets.data?.unreadTotal ?? 0;

  const items = groups.data?.items ?? [];

  return (
    <Screen>
      <View style={styles.header}>
        <Logo size={40} />
        <View style={styles.headerRight}>
          <CoinChip />
          <IconButton
            icon={Settings}
            label={unreadSupport > 0 ? `${t('settings.title')}, ${t('settings.supportUnread', { count: unreadSupport })}` : t('settings.title')}
            badge={unreadSupport}
            onPress={() => router.push('/settings')}
          />
        </View>
      </View>

      {groups.isPending ? (
        <LoadingView />
      ) : groups.isError && items.length === 0 ? (
        <ErrorView error={groups.error} onRetry={() => void groups.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={groups.isRefetching}
              onRefresh={() => void groups.refetch()}
              tintColor={colors.highlight}
              colors={[colors.primary]}
            />
          }
        >
          <AppText variant="title">{t('home.title')}</AppText>

          {items.length === 0 ? (
            // The whole empty card is a shortcut to the same "Create group" flow as the button below.
            <PressableScale
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={`${t('home.emptyTitle')}. ${t('home.createGroup')}`}
              onPress={() => router.push('/create')}
              style={[
                styles.emptyCard,
                { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderRadius: radii.card },
              ]}
            >
              <IconTile icon={Users} hue="primary" tone="solid" size={88} badge={Plus} badgeRing={colors.primarySoft} />
              <AppText variant="title" center>
                {t('home.emptyTitle')}
              </AppText>
              <AppText color="textMuted" center>
                {t('home.emptyBody')}
              </AppText>
            </PressableScale>
          ) : (
            <View style={styles.list}>
              <AddPhotoCard />
              {items.map((g, i) => (
                <Animated.View key={g.id} entering={listEntering(i)}>
                  <GroupCard
                    group={g}
                    now={now}
                    onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id } })}
                  />
                </Animated.View>
              ))}
            </View>
          )}

          <View style={styles.actions}>
            <PillButton label={t('home.createGroup')} onPress={() => router.push('/create')} />
            <Pressable accessibilityRole="button" onPress={() => router.push('/join')} hitSlop={8}>
              <AppText variant="bodyStrong" color="highlight" center style={styles.join}>
                {t('home.joinGroup')}
              </AppText>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 20,
  },
  list: {
    gap: 14,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 36,
    paddingHorizontal: 24,
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  actions: {
    marginTop: 'auto',
    gap: 14,
    alignItems: 'stretch',
  },
  join: {
    textDecorationLine: 'underline',
    paddingVertical: 6,
  },
});
