import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Layers, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getErrorCode } from '@/api/errors';
import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import { useCreateQuickGame, useGetQuickOverview } from '@/api/generated/endpoints/quick/quick';
import type { QuickGameMode, QuickSource } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, InlineError, LoadingView } from '@/components/StateView';
import { QUICK_ICON } from '@/features/packs/packVisuals';
import { CountPicker } from '@/features/quick/CountPicker';
import { drawRandomMember, type HotSeatTarget, HotSeatTargetPicker, RANDOM_TARGET } from '@/features/quick/HotSeatTargetPicker';
import {
  applyQuickState,
  HOT_SEAT_PACK_SLUG,
  openQuickGame,
  rawErrorCode,
  useHotSeatEnabled,
  useQuickEnabled,
} from '@/features/quick/quick';
import { HOT_SEAT_ICON, QuickModePicker } from '@/features/quick/QuickModePicker';
import { QuickRecentRow } from '@/features/quick/QuickRecentRow';
import { QuickSourceRow } from '@/features/quick/QuickSourceRow';
import { useGroupLive, useLivePollInterval } from '@/features/realtime/hooks';
import { useAlertError } from '@/hooks/useAlertError';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useNow } from '@/lib/time';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme';

/**
 * Quick game setup (PLAN §3.7, admin): pick a QUICK pack (or a used-up daily pack to replay) and the round length,
 * then "Start" opens the lobby. Packs the group doesn't own open their detail to unlock. Recent rounds → summary.
 * With `features.hotSeat`: a mode switch on top; "Hot seat" (PLAN §3.8) also asks who sits in it, only offers sources
 * with enough hot-seat questions and caps the round length at what the picked source can supply.
 */
export default function QuickSetupScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const alertError = useAlertError();
  const enabled = useQuickEnabled();
  const now = useNow(60_000);
  useGroupLive(id);
  const refetchInterval = useLivePollInterval(60_000);
  const overview = useGetQuickOverview(id, { query: { enabled: !!id, refetchInterval } });
  // Back from a pack detail after unlocking → the pack is playable now.
  useRefreshOnFocus(overview.refetch);
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedCount, setPickedCount] = useState<number | null>(null);
  const hotSeatEnabled = useHotSeatEnabled();
  const myId = useSessionStore((s) => s.user?.id);
  const [pickedMode, setPickedMode] = useState<QuickGameMode>('CLASSIC');
  const [pickedTarget, setPickedTarget] = useState<HotSeatTarget>(null);
  const hot = hotSeatEnabled && pickedMode === 'HOT_SEAT';
  // Members to put in the hot seat — only needed in that mode.
  const group = useGetGroup(id, { query: { enabled: !!id && hot } });

  const create = useCreateQuickGame({
    mutation: {
      onSuccess: (state) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        applyQuickState(qc, state);
        router.replace({ pathname: '/group/[id]/quick/[gameId]', params: { id, gameId: state.id } });
      },
      onError: (err) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const code = getErrorCode(err);
        const raw = rawErrorCode(err);
        if (code === 'QUICK_GAME_ACTIVE' || code === 'QUICK_NOT_PLAYABLE' || raw === 'QUICK_HOT_SEAT_UNAVAILABLE') {
          void overview.refetch();
        }
        // The picked member left the group meanwhile.
        if (hot && code === 'INVALID_CHOICE') {
          setPickedTarget(null);
          void group.refetch();
        }
        alertError(err);
      },
    },
  });

  if (overview.isPending) return <LoadingView />;
  const data = overview.data;
  if (!data) return <ErrorView error={overview.error} onRetry={() => void overview.refetch()} />;
  if (!enabled) {
    return (
      <Screen edges={['bottom']}>
        <EmptyView icon={QUICK_ICON} hue="sun" title={t('errors.FEATURE_DISABLED')} />
      </Screen>
    );
  }

  const quickSources = data.sources.filter((s) => s.kind === 'QUICK');
  const replaySources = data.sources.filter((s) => s.kind === 'REPLAY');
  // Hot seat: a source needs at least this many hot-seat questions (the API enforces it; 1 until it says more).
  const hotSeatMin = data.hotSeatMinQuestions ?? 1;
  const isSelectable = (s: QuickSource) => s.playable && (!hot || (s.hotSeatCount ?? 0) >= hotSeatMin);
  const playable = data.sources.filter(isSelectable);
  // Default: the first playable pack (QUICK first, the API orders them) and the middle length.
  const selected = playable.find((s) => s.pack.slug === picked) ?? playable[0] ?? null;
  // Hot seat: the round can't be longer than the hot-seat questions the picked source has.
  const counts =
    hot && selected ? data.questionCounts.filter((c) => c <= (selected.hotSeatCount ?? 0)) : data.questionCounts;
  const middle = data.questionCounts[Math.floor(data.questionCounts.length / 2)];
  const count: number | undefined =
    pickedCount !== null && counts.includes(pickedCount)
      ? pickedCount
      : middle !== undefined && counts.includes(middle)
        ? middle
        : counts[counts.length - 1];
  const active = data.activeGame;

  const members = group.data?.members ?? [];
  const target: HotSeatTarget =
    pickedTarget === RANDOM_TARGET || members.some((m) => m.userId === pickedTarget) ? pickedTarget : null;
  const targetName =
    target === RANDOM_TARGET ? t('quick.hotSeat.random') : (members.find((m) => m.userId === target)?.nickname ?? null);
  const freeHotSeatPack = data.sources.find((s) => s.pack.slug === HOT_SEAT_PACK_SLUG && !s.playable) ?? null;
  const openPack = (slug: string) => router.push({ pathname: '/group/[id]/pack/[slug]', params: { id, slug } });

  const pressSource = (source: QuickSource) => {
    if (isSelectable(source)) {
      if (source.pack.slug !== selected?.pack.slug) void Haptics.selectionAsync();
      setPicked(source.pack.slug);
      return;
    }
    if (!source.playable) openPack(source.pack.slug);
  };

  const ready = !!selected && count !== undefined && (!hot || (target !== null && members.length > 0));

  const start = () => {
    if (!selected || count === undefined || create.isPending) return;
    const base = { packSlug: selected.pack.slug, questionCount: count as 5 | 10 | 15 };
    if (!hot) {
      create.mutate({ id, data: base });
      return;
    }
    // "Random" is drawn here, at the moment of starting.
    const targetUserId = target === RANDOM_TARGET ? drawRandomMember(members) : (target ?? undefined);
    if (!targetUserId) return;
    create.mutate({ id, data: { ...base, mode: 'HOT_SEAT', targetUserId } });
  };

  const renderSources = (list: QuickSource[]) =>
    list.map((source) => (
      <QuickSourceRow
        key={source.pack.slug}
        source={source}
        selected={isSelectable(source) && source.pack.slug === selected?.pack.slug}
        onPress={() => pressSource(source)}
        hotSeatMin={hot ? hotSeatMin : undefined}
      />
    ));

  const canStart = data.canHost && !active;

  return (
    <Screen edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={overview.isRefetching}
            onRefresh={() => void overview.refetch()}
            tintColor={colors.highlight}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.intro}>
          <IconTile icon={QUICK_ICON} hue="sun" size={56} />
          <View style={styles.flex}>
            <AppText variant="title">{t('quick.setup.title')}</AppText>
            <AppText variant="caption">{t('quick.setup.subtitle')}</AppText>
          </View>
        </View>

        {active ? (
          <Card tone="sunSoft" borderTone="sun">
            <AppText variant="heading">{t('quick.setup.activeTitle')}</AppText>
            <AppText>{t('quick.setup.activeBody', { name: active.pack.name })}</AppText>
            <PillButton variant="primary" label={t('quick.setup.openActive')} onPress={() => openQuickGame(id, active.id)} />
          </Card>
        ) : null}

        {!data.canHost ? (
          <Card tone="surfaceAlt">
            <View style={styles.intro}>
              <IconTile icon={ShieldCheck} hue="sky" size={44} />
              <AppText style={styles.flex}>{t('quick.setup.adminOnly')}</AppText>
            </View>
          </Card>
        ) : null}

        {data.canHost && hotSeatEnabled ? (
          <View style={styles.section}>
            <AppText variant="heading">{t('quick.hotSeat.modeLabel')}</AppText>
            <QuickModePicker value={hot ? 'HOT_SEAT' : 'CLASSIC'} onChange={setPickedMode} />
          </View>
        ) : null}

        {data.canHost && hot ? (
          <>
            <Card tone="pinkSoft" borderTone="pink">
              <View style={styles.intro}>
                <IconTile icon={HOT_SEAT_ICON} hue="pink" tone="solid" size={44} />
                <AppText style={styles.flex}>{t('quick.hotSeat.explain')}</AppText>
              </View>
            </Card>

            <View style={styles.section}>
              <AppText variant="heading">{t('quick.hotSeat.pickTarget')}</AppText>
              {group.data ? (
                <HotSeatTargetPicker members={members} myId={myId} value={target} onChange={setPickedTarget} />
              ) : group.isError ? (
                <InlineError error={group.error} onRetry={() => void group.refetch()} />
              ) : (
                <AppText variant="caption">{t('quick.hotSeat.loadingMembers')}</AppText>
              )}
            </View>

            {playable.length === 0 ? (
              <Card tone="sunSoft" borderTone="sun">
                <AppText variant="heading">{t('quick.hotSeat.noSourcesTitle')}</AppText>
                <AppText>
                  {freeHotSeatPack ? t('quick.hotSeat.freePackBody') : t('quick.hotSeat.noSourcesBody')}
                </AppText>
                {freeHotSeatPack ? (
                  <PillButton
                    variant="primary"
                    size="sm"
                    label={t('quick.hotSeat.freePackCta', { name: freeHotSeatPack.pack.name })}
                    onPress={() => openPack(freeHotSeatPack.pack.slug)}
                  />
                ) : null}
              </Card>
            ) : null}
          </>
        ) : null}

        {data.canHost ? (
          <>
            <View style={styles.section}>
              <AppText variant="heading">{t('quick.setup.partyPacks')}</AppText>
              {quickSources.length > 0 ? (
                renderSources(quickSources)
              ) : (
                <EmptyView compact icon={Layers} hue="sun" title={t('quick.setup.noPartyPacks')} />
              )}
            </View>

            {replaySources.length > 0 ? (
              <View style={styles.section}>
                <AppText variant="heading">{t('quick.setup.replay')}</AppText>
                <AppText variant="caption">{t('quick.setup.replayBody')}</AppText>
                {renderSources(replaySources)}
              </View>
            ) : null}

            {count !== undefined ? (
              <View style={styles.section}>
                <AppText variant="heading">{t('quick.setup.length')}</AppText>
                <CountPicker options={counts} value={count} onChange={setPickedCount} />
              </View>
            ) : null}
          </>
        ) : null}

        {data.recent.length > 0 ? (
          <Card>
            <AppText variant="heading">{t('quick.recent.title')}</AppText>
            {data.recent.map((game) => (
              <QuickRecentRow key={game.id} game={game} now={now} onPress={() => openQuickGame(id, game.id)} />
            ))}
          </Card>
        ) : null}
      </ScrollView>

      {canStart ? (
        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
          <AppText variant="caption" center numberOfLines={1}>
            {!selected || count === undefined
              ? t('quick.setup.pickPack')
              : !hot
                ? t('quick.setup.summary', { name: selected.pack.name, count })
                : targetName
                  ? t('quick.hotSeat.summary', { name: selected.pack.name, count, target: targetName })
                  : t('quick.hotSeat.pickTargetFirst')}
          </AppText>
          <PillButton
            label={t('quick.setup.start')}
            disabled={!ready}
            loading={create.isPending}
            onPress={start}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 32,
    gap: 22,
  },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: 10,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
