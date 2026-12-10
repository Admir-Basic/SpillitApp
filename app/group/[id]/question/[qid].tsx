import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { EllipsisVertical, Share2 } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FlipInEasyY } from 'react-native-reanimated';

import { getErrorCode } from '@/api/errors';
import { getGetGroupQueryKey, useGetGroup } from '@/api/generated/endpoints/groups/groups';
import {
  getGetQuestionQueryKey,
  revealQuestion,
  useAnswerQuestion,
  useGetQuestion,
} from '@/api/generated/endpoints/questions/questions';
import type { Question } from '@/api/generated/model';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { ErrorView, LoadingView } from '@/components/StateView';
import { showToast } from '@/components/Toast';
import { QuestionChat } from '@/features/chat/QuestionChat';
import { invalidateQuestionViews } from '@/features/group/invalidate';
import { isPredictionSettling } from '@/features/predictions/predictions';
import { setViewingQuestion } from '@/features/push/push';
import { QuestionHeader } from '@/features/question/QuestionHeader';
import { ResultsView } from '@/features/question/ResultsView';
import { RevealView } from '@/features/question/RevealView';
import { canShareResults, ShareResultSheet } from '@/features/question/ShareResultSheet';
import { StreakChip } from '@/features/question/StreakChip';
import { VoteView } from '@/features/question/VoteView';
import { useGroupLive, useLivePollInterval } from '@/features/realtime/hooks';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { syncWidget } from '@/features/widget/sync';
import { useAndroidKeyboardInset } from '@/hooks/useAndroidKeyboardInset';
import { useNow } from '@/lib/time';
import { useTheme } from '@/theme';

/** Fallback poll while the socket is down (live updates come over Socket.IO otherwise). */
const POLL_MS = 60_000;
/** A closed question with my prediction is scored by the worker within a minute — poll until it's settled. */
const SETTLE_POLL_MS = 15_000;

/** Question flow: B (waiting/reveal) → C (vote) → D (results + chat) — PLAN.md §4.5. */
export default function QuestionScreen() {
  const { id = '', qid = '' } = useLocalSearchParams<{ id: string; qid: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const now = useNow(60_000);
  const group = useGetGroup(id);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardInset = useAndroidKeyboardInset(scrollRef);

  useGroupLive(id);
  useFocusEffect(
    useCallback(() => {
      setViewingQuestion(qid);
      return () => setViewingQuestion(null);
    }, [qid]),
  );

  const questionKey = getGetQuestionQueryKey(id, qid);
  const interval = useLivePollInterval(POLL_MS);
  const question = useGetQuestion(id, qid, {
    query: {
      refetchInterval: (query) =>
        query.state.data?.status === 'CLOSED'
          ? isPredictionSettling(query.state.data)
            ? SETTLE_POLL_MS
            : false
          : interval,
    },
  });

  const setQuestion = (q: Question) => {
    queryClient.setQueryData(questionKey, q);
    invalidateQuestionViews(queryClient, id);
  };

  const answer = useAnswerQuestion({
    mutation: {
      onSuccess: (q) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setQuestion(q);
        // Coins for the vote (+1, +5 first answer of the day, streak bonus) — PLAN §7.1.
        if (q.coinsEarned) showToast(t('question.coinsEarned', { count: q.coinsEarned }));
        // Voting on the question of the day can move my streak (group detail → me.streak).
        if (q.kind === 'DAILY') void queryClient.invalidateQueries({ queryKey: getGetGroupQueryKey(id) });
        // Home-screen widget (PLAN §3.18): "New question" → "Answered" + the new streak (no-op when the feature is off).
        if (q.kind === 'DAILY') void syncWidget({ force: true });
      },
      onError: (err) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const code = getErrorCode(err);
        if (code === 'ALREADY_ANSWERED' || code === 'QUESTION_CLOSED') void question.refetch();
      },
    },
  });

  const q = question.data;
  const streak = group.data?.me.streak;
  const canReport = !!q && q.status !== 'WAITING';
  // Share results as an image — only once the results are visible to me (and not withheld).
  const canShare = !!q && canShareResults(q);

  const openMenu = () => {
    if (!q) return;
    Alert.alert(t('question.menu'), undefined, [
      { text: t('question.report'), style: 'destructive', onPress: () => setReportTarget({ type: 'QUESTION', id: q.id }) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const headerOptions = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <View style={styles.headerRight}>
            {streak !== undefined ? <StreakChip streak={streak} /> : null}
            {canShare ? <IconButton icon={Share2} label={t('share.action')} onPress={() => setShareOpen(true)} /> : null}
            {canReport ? <IconButton icon={EllipsisVertical} label={t('question.menu')} onPress={openMenu} /> : null}
          </View>
        ),
      }}
    />
  );

  const reportSheet = (
    <ReportSheet key={reportTarget?.id ?? 'none'} groupId={id} target={reportTarget} onClose={() => setReportTarget(null)} />
  );

  if (question.isPending) return <LoadingView />;
  if (question.isError || !q) return <ErrorView error={question.error} onRetry={() => void question.refetch()} />;

  const groupName = group.data?.name ?? '';

  if (q.status === 'WAITING') {
    return (
      <Screen edges={['bottom']}>
        {headerOptions}
        <RevealView
          question={q}
          groupName={groupName}
          reveal={async () => {
            try {
              return await revealQuestion(id, qid);
            } catch (err) {
              // Someone else may have revealed it a moment earlier.
              const fresh = await question.refetch();
              if (fresh.data && fresh.data.status !== 'WAITING') return fresh.data;
              throw err;
            }
          }}
          onRevealed={setQuestion}
        />
      </Screen>
    );
  }

  const showResults = q.myAnswer !== null || q.status === 'CLOSED';
  const refresh = () => void question.refetch();

  if (showResults) {
    return (
      <Screen edges={['bottom']}>
        {headerOptions}
        <QuestionChat
          question={q}
          myNickname={group.data?.me.nickname ?? ''}
          refreshing={question.isRefetching}
          onRefresh={refresh}
          header={
            <>
              <Animated.View entering={FlipInEasyY.duration(380)}>
                <QuestionHeader question={q} now={now} />
              </Animated.View>
              <Animated.View entering={FadeIn.duration(250)}>
                <ResultsView question={q} />
              </Animated.View>
            </>
          }
        />
        {canShare ? (
          <ShareResultSheet
            visible={shareOpen}
            onClose={() => setShareOpen(false)}
            question={q}
            groupName={group.data?.name ?? ''}
          />
        ) : null}
        {reportSheet}
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      {headerOptions}
      {/* Keyboard-safe for WRITE questions (PLAN §3.14): the answer field + send button stay above the keyboard. */}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, keyboardInset > 0 && { paddingBottom: keyboardInset + 20 }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={question.isRefetching}
              onRefresh={refresh}
              tintColor={colors.highlight}
              colors={[colors.primary]}
            />
          }
        >
          <Animated.View entering={FlipInEasyY.duration(380)}>
            <QuestionHeader question={q} now={now} />
          </Animated.View>
          <Animated.View entering={FadeIn.duration(250)}>
            <VoteView
              question={q}
              submitting={answer.isPending}
              error={answer.error}
              onSubmit={(choice, prediction) =>
                answer.mutate({ id, qid, data: prediction ? { choice, prediction } : { choice } })
              }
              onSubmitText={(text) => answer.mutate({ id, qid, data: { text } })}
            />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
      {reportSheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 48,
    gap: 28,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
