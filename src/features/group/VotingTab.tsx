import { router } from 'expo-router';
import { CalendarClock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useGetGroupToday } from '@/api/generated/endpoints/questions/questions';
import { useGetQuickOverview } from '@/api/generated/endpoints/quick/quick';
import type { GroupDetail, TodaySlot } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { AiQuestionsCard } from '@/features/aiQuestions/AiQuestionsCard';
import { AwardsCard } from '@/features/awards/AwardsCard';
import { refreshPhotoOverview } from '@/features/photo/photo';
import { PhotoChallengeCard } from '@/features/photo/PhotoChallengeCard';
import { QuickGameCard } from '@/features/quick/QuickGameCard';
import { useQuickEnabled } from '@/features/quick/quick';
import { useLivePollInterval } from '@/features/realtime/hooks';
import { RecapCard } from '@/features/recap/RecapCard';
import { YearRecapCard } from '@/features/recap/YearRecapCard';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

import { InactiveState } from './InactiveState';
import { SlotButton } from './SlotButton';
import { StreakSaveCard } from './StreakSaveCard';

type Props = {
  group: GroupDetail;
  bottomInset: number;
  /** "+ Unlock a pack" → the Packs tab. */
  onOpenPacks?: () => void;
};

/** Voting tab: state A (inactive) or E (slot list) — PLAN.md §4.5, §3.6. */
export function VotingTab({ group, bottomInset, onOpenPacks }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Live over the socket (question:* / answer:new / member:*); slow poll only while it's down.
  const refetchInterval = useLivePollInterval(60_000);
  const today = useGetGroupToday(group.id, { query: { refetchInterval } });
  const now = useNow(30_000);
  // Quick game (PLAN §3.7): live banner on top while a game runs, otherwise an entry card below the slots.
  const quickEnabled = useQuickEnabled();
  const quick = useGetQuickOverview(group.id, {
    query: { enabled: quickEnabled && group.isActive, refetchInterval },
  });
  const quickOverview = quickEnabled && group.isActive ? quick.data : undefined;
  const quickCard = quickOverview ? <QuickGameCard groupId={group.id} overview={quickOverview} /> : null;
  const quickLive = !!quickOverview?.activeGame;

  const openSlot = (slot: TodaySlot) => {
    if (!slot.question) return;
    router.push({
      pathname: '/group/[id]/question/[qid]',
      params: { id: group.id, qid: slot.question.id },
    });
  };

  if (today.isPending) return <LoadingView />;
  // A failed background refetch keeps showing the last slots (offline banner explains); no data at all → error.
  const data = today.data;
  if (!data) return <ErrorView error={today.error} onRetry={() => void today.refetch()} />;

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
      refreshControl={
        <RefreshControl
          refreshing={today.isRefetching}
          onRefresh={() => {
            void today.refetch();
            if (quickOverview) void quick.refetch();
            refreshPhotoOverview(group.id);
          }}
          tintColor={colors.highlight}
          colors={[colors.primary]}
        />
      }
    >
      {quickLive ? quickCard : null}
      <YearRecapCard groupId={group.id} now={now} />
      <RecapCard group={group} now={now} />
      <AwardsCard group={group} now={now} />
      {!data.isActive ? (
        <InactiveState group={group} />
      ) : (
        <>
          <StreakSaveCard group={group} now={now} />
          {/* Weekly photo challenge (PLAN §3.13): loud above the slots only while it waits for my photo. */}
          <PhotoChallengeCard group={group} placement="top" />
          <View style={styles.slots}>
            {data.slots.length === 0 ? (
              <EmptyView compact icon={CalendarClock} hue="sky" title={t('group.noSlots')} body={t('group.noSlotsBody')} />
            ) : null}
            {data.slots.map((slot) => (
              <View key={slot.slotKey} style={styles.slot}>
                <SlotButton slot={slot} memberCount={data.memberCount} now={now} onPress={openSlot} />
                {/* "Base pack: N of 60 left" belongs to the question of the day. */}
                {slot.slotKey === 'DAILY' && data.dailyPack && data.dailyPack.used < data.dailyPack.total ? (
                  <AppText variant="caption" center>
                    {t('group.dailyPackLeft', {
                      count: data.dailyPack.total - data.dailyPack.used,
                      total: data.dailyPack.total,
                    })}
                  </AppText>
                ) : null}
              </View>
            ))}
          </View>

          <PhotoChallengeCard group={group} placement="bottom" />
          {quickLive ? null : quickCard}
          {/* "Questions about your crew" (PLAN §3.15), next to "Ask the group"; renders nothing while unavailable. */}
          <AiQuestionsCard group={group} />

          <View style={styles.footer}>
            {onOpenPacks ? <PillButton variant="soft" label={t('group.unlockPack')} onPress={onOpenPacks} /> : null}
            <PillButton
              variant="ghost"
              label={t('group.askGroup')}
              onPress={() => router.push({ pathname: '/group/[id]/ask', params: { id: group.id } })}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 24,
  },
  slots: {
    gap: 14,
  },
  slot: {
    gap: 8,
  },
  footer: {
    gap: 12,
  },
});
