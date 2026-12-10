import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Share2, Trophy } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useGetWeeklyAward } from '@/api/generated/endpoints/awards/awards';
import { useGetGroup } from '@/api/generated/endpoints/groups/groups';
import { AppText } from '@/components/AppText';
import { celebrate } from '@/components/Confetti';
import { IconButton } from '@/components/IconButton';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { AwardRow } from '@/features/awards/AwardRow';
import { knownAwards } from '@/features/awards/awards';
import { AwardsShareSheet } from '@/features/awards/AwardsShareSheet';
import { knownPairs, PairRow } from '@/features/awards/PairRow';
import { formatPeriod } from '@/features/recap/format';
import { useSessionStore } from '@/stores/session';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

/** Awards already celebrated in this app session (re-opening the screen doesn't fire the confetti again). */
const celebrated = new Set<string>();

/** One award card after another — the "ceremony". Reduced motion skips it (Reanimated's ReduceMotion.System). */
function awardEntering(index: number) {
  return FadeInDown.duration(320).delay(180 + Math.min(index, 6) * 110);
}

/**
 * Weekly awards (PLAN §3.10): week, totals, then the awards one by one. Confetti once if I'm among the winners;
 * "Share" → the awards as one image (names only).
 */
export default function AwardsScreen() {
  const { id = '', awardId = '' } = useLocalSearchParams<{ id: string; awardId: string }>();
  const { t, i18n } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const myId = useSessionStore((s) => s.user?.id);
  const group = useGetGroup(id);
  const query = useGetWeeklyAward(id, awardId);
  const [shareOpen, setShareOpen] = useState(false);

  const data = query.data;
  const awards = data ? knownAwards(data.awards) : [];
  const pairs = data ? knownPairs(data.pairs) : [];
  const iWon = !!myId && awards.some((a) => a.member.userId === myId);
  const canShare = awards.length > 0 || pairs.length > 0;

  useEffect(() => {
    if (!iWon || celebrated.has(awardId)) return;
    celebrated.add(awardId);
    celebrate();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [iWon, awardId]);

  const header = (
    <Stack.Screen
      options={{
        title: t('awards.title'),
        headerRight: () =>
          canShare ? <IconButton icon={Share2} label={t('awards.share')} onPress={() => setShareOpen(true)} /> : null,
      }}
    />
  );

  if (query.isPending) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <LoadingView />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <ErrorView error={query.error} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }

  const fg = onGradient(gradients.hot);
  const totals = [
    { key: 'questions', value: String(data.totals.questions), label: t('awards.totals.questions', { count: data.totals.questions }) },
    { key: 'answers', value: String(data.totals.answers), label: t('awards.totals.answers', { count: data.totals.answers }) },
    { key: 'participation', value: `${Math.round(data.totals.participationPct)}%`, label: t('awards.totals.participation') },
  ];

  return (
    <Screen edges={['bottom']}>
      {header}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.highlight}
            colors={[colors.primary]}
          />
        }
      >
        <View
          style={[
            styles.hero,
            {
              backgroundColor: colors.primary,
              backgroundImage: linearGradient(gradients.hot),
              borderRadius: radii.card,
              boxShadow: shadows.glow(colors.pink),
            },
          ]}
        >
          <IconTile icon={Trophy} size={64} background={alpha(fg, 0.18)} color={fg} />
          <AppText variant="hero" center style={{ color: fg }}>
            {iWon ? t('awards.heroWinner') : t('awards.hero')}
          </AppText>
          <AppText variant="bodyStrong" center style={{ color: fg }}>
            {formatPeriod(data.weekStart, data.weekEnd, i18n.language)}
          </AppText>
        </View>

        <View style={styles.totals}>
          {totals.map((item) => (
            <View
              key={item.key}
              accessible
              accessibilityLabel={`${item.value} ${item.label}`}
              style={[styles.total, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.input }]}
            >
              <AppText variant="title" center>
                {item.value}
              </AppText>
              <AppText variant="caption" center numberOfLines={1}>
                {item.label}
              </AppText>
            </View>
          ))}
        </View>

        {awards.length === 0 ? (
          pairs.length === 0 ? (
            <EmptyView compact icon={Trophy} hue="sun" title={t('awards.empty.title')} body={t('awards.empty.body')} />
          ) : null
        ) : (
          <View style={styles.list}>
            {awards.map((a, i) => (
              <Animated.View key={a.key} entering={awardEntering(i)}>
                <AwardRow award={a} mine={a.member.userId === myId} />
              </Animated.View>
            ))}
          </View>
        )}

        {/* Rivals and pairs (PLAN §3.19) after the awards; missing on older backends. */}
        {pairs.length > 0 ? (
          <View style={styles.list}>
            <AppText variant="heading">{t('rivals.heading')}</AppText>
            {pairs.map((p, i) => (
              <Animated.View key={p.key} entering={awardEntering(awards.length + i)}>
                <PairRow pair={p} />
              </Animated.View>
            ))}
          </View>
        ) : null}

        {canShare ? <PillButton label={t('awards.share')} onPress={() => setShareOpen(true)} /> : null}
      </ScrollView>

      {canShare ? (
        <AwardsShareSheet
          visible={shareOpen}
          onClose={() => setShareOpen(false)}
          awards={data}
          groupName={group.data?.name ?? ''}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 18,
  },
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 26,
    paddingHorizontal: 20,
  },
  totals: {
    flexDirection: 'row',
    gap: 10,
  },
  total: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderWidth: 1,
  },
  list: {
    gap: 12,
  },
});
