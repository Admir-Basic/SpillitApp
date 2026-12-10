import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CircleSlash, EllipsisVertical } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import { useGetQuickGame, useGetQuickOverview } from '@/api/generated/endpoints/quick/quick';
import { IconButton } from '@/components/IconButton';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { isQuickActive, useQuickGuestsEnabled } from '@/features/quick/quick';
import { QuickHostSheet } from '@/features/quick/QuickHostSheet';
import { QuickLobby } from '@/features/quick/QuickLobby';
import { QuickRound } from '@/features/quick/QuickRound';
import { QuickShareSheet } from '@/features/quick/QuickShareSheet';
import { QuickSummaryView } from '@/features/quick/QuickSummaryView';
import { useQuickControls } from '@/features/quick/useQuickControls';
import { useQuickGuests } from '@/features/quick/useQuickGuests';
import { useGroupLive, useLivePollInterval } from '@/features/realtime/hooks';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';

/**
 * Fallback poll while the socket is down. Shorter than the 60 s elsewhere: a quick game is played live at the table,
 * and `quick:updated` normally drives every change.
 */
const POLL_MS = 10_000;

/** Sheet → Alert: wait for the sheet to slide away first (iOS can't present over a closing modal). */
const SHEET_CLOSE_MS = 420;

/**
 * Quick game (PLAN §3.7) — one screen driven by `status`: LOBBY → PLAYING (question OPEN → CLOSED, admin moves on)
 * → FINISHED (summary) / CANCELLED. Live via `quick:updated` (group room) → refetch of this game.
 * Header ⋮ (host): end / cancel; with guests (PLAN §3.12) it opens the host sheet (invite link + QR, players, end).
 */
export default function QuickGameScreen() {
  const { id = '', gameId = '' } = useLocalSearchParams<{ id: string; gameId: string }>();
  const { t } = useTranslation();
  const [shareOpen, setShareOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const guestsEnabled = useQuickGuestsEnabled();
  useGroupLive(id);
  const interval = useLivePollInterval(POLL_MS);
  const game = useGetQuickGame(id, gameId, {
    query: {
      enabled: !!id && !!gameId,
      refetchInterval: (query) => {
        const status = query.state.data?.status;
        return status === 'FINISHED' || status === 'CANCELLED' ? false : interval;
      },
    },
  });
  useRefreshOnFocus(game.refetch);
  const data = game.data;
  // `minPlayers` for the admin's Start button lives in the overview.
  const overview = useGetQuickOverview(id, { query: { enabled: data?.status === 'LOBBY' && data.canControl } });
  const group = useGetGroup(id, { query: { enabled: data?.status === 'FINISHED' } });
  const controls = useQuickControls(id, gameId);
  const guests = useQuickGuests({ id: gameId, groupId: id });

  const backToGroup = () => router.dismissTo({ pathname: '/group/[id]', params: { id, tab: 'voting' } });

  const confirmEnd = () => {
    if (!data) return;
    const lobby = data.status === 'LOBBY';
    Alert.alert(
      lobby ? t('quick.end.cancelTitle') : t('quick.end.title'),
      lobby ? t('quick.end.cancelBody') : t('quick.end.body'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: lobby ? t('quick.end.cancelConfirm') : t('quick.end.confirm'), style: 'destructive', onPress: controls.end },
      ],
    );
  };

  const hostActive = !!data && data.canControl && isQuickActive(data);
  // With guests available the ⋮ is a menu (invite guests, players, end); without them it ends the game directly.
  const hostMenu = hostActive && (guestsEnabled || data.guestsEnabled === true);
  const endFromMenu = () => {
    setMenuOpen(false);
    setTimeout(confirmEnd, SHEET_CLOSE_MS);
  };

  const header = (
    <Stack.Screen
      options={{
        title: t('quick.title'),
        headerRight: () =>
          hostActive ? (
            <IconButton
              icon={EllipsisVertical}
              label={hostMenu ? t('quick.guests.menuTitle') : t('quick.end.menu')}
              onPress={hostMenu ? () => setMenuOpen(true) : confirmEnd}
            />
          ) : null,
      }}
    />
  );

  if (game.isPending) return <LoadingView />;
  if (!data) {
    return (
      <Screen edges={['bottom']}>
        <ErrorView error={game.error} onRetry={() => void game.refetch()} />
        <View style={styles.footer}>
          <PillButton variant="ghost" label={t('quick.summary.backToGroup')} onPress={backToGroup} />
        </View>
      </Screen>
    );
  }

  const refresh = () => void game.refetch();

  return (
    <Screen edges={['bottom']}>
      {header}
      {data.status === 'LOBBY' ? (
        <QuickLobby
          game={data}
          controls={controls}
          guests={guests}
          minPlayers={overview.data?.minPlayers}
          refreshing={game.isRefetching}
          onRefresh={refresh}
          onCancel={confirmEnd}
        />
      ) : data.status === 'PLAYING' ? (
        <QuickRound
          game={data}
          gameUpdatedAt={game.dataUpdatedAt}
          controls={controls}
          refreshing={game.isRefetching}
          onRefresh={refresh}
        />
      ) : data.status === 'FINISHED' && data.summary ? (
        <>
          <QuickSummaryView
            game={data}
            summary={data.summary}
            onShare={() => setShareOpen(true)}
            onNewRound={
              data.canControl ? () => router.replace({ pathname: '/group/[id]/quick', params: { id } }) : undefined
            }
            onBack={backToGroup}
          />
          <QuickShareSheet
            visible={shareOpen}
            onClose={() => setShareOpen(false)}
            game={data}
            summary={data.summary}
            groupName={group.data?.name ?? ''}
          />
        </>
      ) : (
        // CANCELLED (or a finished game without a summary — nothing was played).
        <EmptyView
          icon={CircleSlash}
          hue="sun"
          title={t('quick.cancelled.title')}
          body={t('quick.cancelled.body')}
          action={{ label: t('quick.summary.backToGroup'), onPress: backToGroup }}
        />
      )}
      {hostMenu ? (
        <QuickHostSheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          game={data}
          guests={guests}
          onEnd={endFromMenu}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: {
    padding: 20,
  },
});
