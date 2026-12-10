import { router, useLocalSearchParams } from 'expo-router';
import { CalendarX } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useGetGroupHistory, useGetGroupToday } from '@/api/generated/endpoints/questions/questions';
import type { HistoryItem } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/StateView';
import { DayStrip } from '@/features/history/DayStrip';
import { listEntering } from '@/lib/motion';
import { addDays, formatDay } from '@/lib/time';
import { useTheme } from '@/theme';

const DAYS = 30;

function localYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * History (PLAN.md §4.5): day strip + that day's questions.
 * Tapping a question opens its screen (results + chat). TODO(Faza 6): pager per day, search / "questions I won" filter.
 */
export default function HistoryScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const today = useGetGroupToday(id);
  const history = useGetGroupHistory(id);
  const todayYmd = today.data?.forDate ?? localYmd();
  const [selected, setSelected] = useState<string | null>(null);
  const day = selected ?? todayYmd;

  const days = Array.from({ length: DAYS }, (_, i) => addDays(todayYmd, i - (DAYS - 1)));
  const items = history.data?.items ?? [];
  const missed = new Set(items.filter((it) => !it.answeredByMe).map((it) => it.forDate));
  const dayItems = items.filter((it) => it.forDate === day);

  const title = (it: HistoryItem) =>
    it.kind === 'DAILY'
      ? t('group.questionOfTheDay')
      : it.kind === 'CUSTOM'
        ? t('group.customQuestion')
        : `${it.pack?.emoji ?? ''} ${it.pack?.name ?? ''}`.trim();

  return (
    <Screen edges={['bottom']}>
      <View style={styles.strip}>
        <DayStrip days={days} today={todayYmd} selected={day} missed={missed} onSelect={setSelected} />
      </View>
      {history.isPending ? (
        <LoadingView />
      ) : history.isError && !history.data ? (
        <ErrorView error={history.error} onRetry={() => void history.refetch()} />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={history.isRefetching}
              onRefresh={() => void history.refetch()}
              tintColor={colors.highlight}
              colors={[colors.primary]}
            />
          }
        >
          <AppText variant="title">
            {day === todayYmd ? t('history.today') : formatDay(day, i18n.language, { weekday: 'long' })}
          </AppText>
          {dayItems.length === 0 ? (
            <EmptyView
              compact
              icon={CalendarX}
              hue="sky"
              title={items.length === 0 ? t('history.emptyAll') : t('history.empty')}
              body={items.length === 0 ? t('history.emptyAllBody') : undefined}
            />
          ) : (
            dayItems.map((it, i) => (
              <Animated.View key={`${day}:${it.id}`} entering={listEntering(i)}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/group/[id]/question/[qid]', params: { id, qid: it.id } })
                  }
                  style={({ pressed }) => [
                    styles.item,
                    {
                      backgroundColor: colors.surface,
                      borderRadius: radii.card,
                      borderColor: it.answeredByMe ? colors.border : colors.pink,
                      boxShadow: shadows.card,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    },
                  ]}
                >
                  <AppText variant="label" color="primaryText">
                    {title(it)}
                  </AppText>
                  <AppText variant="heading">{it.text ?? t('history.notRevealed')}</AppText>
                  <Chip
                    hue={it.answeredByMe ? 'sky' : 'pink'}
                    tone="soft"
                    label={
                      it.answeredByMe
                        ? t('history.answered', { count: it.answersCount })
                        : it.status === 'CLOSED'
                          ? t('history.missed', { count: it.answersCount })
                          : t('history.open', { count: it.answersCount })
                    }
                  />
                </Pressable>
              </Animated.View>
            ))
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  strip: {
    paddingVertical: 8,
  },
  content: {
    padding: 20,
    gap: 14,
  },
  item: {
    padding: 18,
    gap: 8,
    borderWidth: 2,
  },
});
