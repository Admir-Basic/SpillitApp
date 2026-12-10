import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isNetworkError } from '@/api/errors';
import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import { IconButton } from '@/components/IconButton';
import { PillButton } from '@/components/PillButton';
import { ErrorView, LoadingView } from '@/components/StateView';
import { type GroupTab, GroupTabBar } from '@/features/group/GroupTabBar';
import { VotingTab } from '@/features/group/VotingTab';
import { InfoTab } from '@/features/info/InfoTab';
import { PacksTab } from '@/features/packs/PacksTab';
import { useGroupLive } from '@/features/realtime/hooks';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useTheme } from '@/theme';

const TAB_BAR_SPACE = 96;

function tabFromParam(tab: string | undefined): GroupTab {
  return tab === 'info' || tab === 'packs' ? tab : 'voting';
}

/** Group screen — Voting + Packs + Info tabs (PLAN.md §4.5, §4.6, §4.7). `tab` param: voting | packs | info. */
export default function GroupScreen() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<GroupTab>(tabFromParam(tab));
  // Coming back here with a new `tab` param (e.g. pack detail → Voting after an unlock) switches the tab.
  const [tabParam, setTabParam] = useState(tab);
  if (tab !== tabParam) {
    setTabParam(tab);
    if (tab) setActiveTab(tabFromParam(tab));
  }
  const group = useGetGroup(id ?? '', { query: { enabled: !!id } });
  useRefreshOnFocus(group.refetch);
  useGroupLive(id);

  const tabBarBottom = Math.max(insets.bottom, 12);
  const contentBottom = tabBarBottom + TAB_BAR_SPACE;

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <Stack.Screen
        options={{
          title: group.data?.name ?? t('group.title'),
          headerRight: () =>
            id ? (
              <IconButton
                icon={CalendarDays}
                label={t('history.title')}
                onPress={() => router.push({ pathname: '/group/[id]/history', params: { id } })}
              />
            ) : null,
        }}
      />

      {group.isPending ? (
        <LoadingView />
      ) : !group.data || (group.isError && !isNetworkError(group.error)) ? (
        // Offline refetch failures keep the cached group on screen; "not a member" / "not found" don't.
        <View style={styles.flex}>
          <ErrorView error={group.error} onRetry={() => void group.refetch()} />
          <View style={[styles.homeBtn, { paddingBottom: contentBottom - TAB_BAR_SPACE }]}>
            <PillButton variant="ghost" label={t('common.goHome')} onPress={() => router.dismissTo('/')} />
          </View>
        </View>
      ) : (
        <>
          {activeTab === 'voting' ? (
            <VotingTab group={group.data} bottomInset={contentBottom} onOpenPacks={() => setActiveTab('packs')} />
          ) : activeTab === 'packs' ? (
            <PacksTab group={group.data} bottomInset={contentBottom} />
          ) : (
            <InfoTab group={group.data} bottomInset={contentBottom} />
          )}
          <GroupTabBar
            value={activeTab}
            onChange={setActiveTab}
            bottom={tabBarBottom}
            infoBadge={group.data.me.role === 'ADMIN' ? group.data.pendingRequestsCount : undefined}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  homeBtn: {
    paddingHorizontal: 20,
  },
});
