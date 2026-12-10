import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { getErrorCode, useErrorMessage } from '@/api/errors';
import { getGetQuestionQueryKey, useNudgeQuestion } from '@/api/generated/endpoints/questions/questions';
import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { showToast } from '@/components/Toast';
import { PredictionResultCard } from '@/features/predictions/PredictionResultCard';
import { WriteResults } from '@/features/write/WriteResults';
import { useWinnerCelebration } from '@/hooks/useWinnerCelebration';
import { useTheme } from '@/theme';

import { RatingRow } from './RatingRow';
import { ResultBar } from './ResultBar';
import { TeamsResults } from './TeamsResults';

type Props = {
  question: Question;
  /**
   * Options to tag in the bars — e.g. what the person in the hot seat picked (quick game, PLAN §3.8):
   * `{ keys: question.hotSeat.answer, label: "Amra's answer" }`.
   */
  answerBadge?: { keys: string[]; label: string };
};

/**
 * State D — results (PLAN.md §4.5 D, §5.3): bars (live over the socket), "X of Y answered" →
 * who's missing + "Nudge them 👉", rating. The chat is rendered below by the question screen.
 * TODO(Faza 6): share as image.
 */
export function ResultsView({ question, answerBadge }: Props) {
  useWinnerCelebration(question);
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  const [showMissing, setShowMissing] = useState(false);
  const results = question.results;
  const optionsByKey = new Map(question.options.map((o) => [o.key, o]));
  const notAnswered = results?.notAnswered ?? [];
  const questionKey = getGetQuestionQueryKey(question.groupId, question.id);

  const markNudged = () => {
    const prev = queryClient.getQueryData<Question>(questionKey);
    if (prev) queryClient.setQueryData<Question>(questionKey, { ...prev, canNudge: false });
  };

  const nudge = useNudgeQuestion({
    mutation: {
      onSuccess: ({ nudged }) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        markNudged();
        setShowMissing(false);
        showToast(t('question.results.nudged', { count: nudged }));
      },
      onError: (err) => {
        const code = getErrorCode(err);
        if (code === 'ALREADY_NUDGED' || code === 'NOTHING_TO_NUDGE') {
          markNudged();
          setShowMissing(false);
          showToast(errorMessage(err));
          void queryClient.invalidateQueries({ queryKey: questionKey });
        }
      },
    },
  });
  const nudgeError = nudge.error && !['ALREADY_NUDGED', 'NOTHING_TO_NUDGE'].includes(getErrorCode(nudge.error) ?? '');

  const renderResults = () => {
    if (!results) return null;
    if (question.type === 'TEAMS') return <TeamsResults question={question} />;
    // Written answers (PLAN §3.14) — handles the "not enough answers yet" state itself.
    if (question.type === 'WRITE') return <WriteResults question={question} />;
    if (results.hidden) {
      return (
        <Card tone="sunSoft" borderTone="sun" style={styles.hidden}>
          <IconTile icon={EyeOff} hue="sun" tone="solid" size={56} />
          <AppText variant="heading" center>
            {t('question.results.hidden', { count: results.minVotesToShow })}
          </AppText>
        </Card>
      );
    }
    return (
      <View style={styles.bars}>
        {results.options.map((r, i) => (
          <Animated.View key={r.key} layout={LinearTransition.springify()}>
            <ResultBar
              result={r}
              option={optionsByKey.get(r.key)}
              rank={i}
              winner={results.winnerKeys.includes(r.key)}
              showVoters={!question.isAnonymous}
              badge={answerBadge?.keys.includes(r.key) ? answerBadge.label : undefined}
            />
          </Animated.View>
        ))}
        {question.isAnonymous ? (
          <AppText variant="caption" center>
            {t('question.results.anonymousNote')}
          </AppText>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.meta}>
        <Pressable
          accessibilityRole="button"
          disabled={notAnswered.length === 0}
          onPress={() => setShowMissing(true)}
          style={[styles.chip, { backgroundColor: colors.primarySoft, borderRadius: radii.pill }]}
        >
          <AppText variant="bodyStrong" color="primaryText">
            {t('question.results.answered', { answered: question.answersCount, total: question.eligibleCount })}
            {notAnswered.length > 0 ? ' ›' : ''}
          </AppText>
        </Pressable>
        {question.status === 'CLOSED' ? (
          <Chip label={t('question.results.closed')} hue="pink" tone="soft" size="md" />
        ) : question.canNudge ? (
          <PillButton size="sm" variant="primary" label={t('question.results.nudge')} onPress={() => setShowMissing(true)} />
        ) : null}
      </View>

      {renderResults()}

      <PredictionResultCard question={question} />

      <RatingRow question={question} />

      <Sheet visible={showMissing} onClose={() => setShowMissing(false)} title={t('question.results.notAnsweredTitle')}>
        <View style={styles.missing}>
          {notAnswered.map((m) => (
            <View key={m.userId} style={styles.missingRow}>
              <Avatar uri={m.avatarUrl} name={m.nickname} size={40} ring="surface" />
              <AppText variant="bodyStrong">{m.nickname}</AppText>
            </View>
          ))}
        </View>
        {nudgeError ? <AppText color="danger">{errorMessage(nudge.error)}</AppText> : null}
        {question.canNudge ? (
          <PillButton
            label={t('question.results.nudge')}
            loading={nudge.isPending}
            onPress={() => nudge.mutate({ id: question.groupId, qid: question.id })}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 18,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  bars: {
    gap: 16,
  },
  hidden: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  missing: {
    gap: 12,
  },
  missingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
