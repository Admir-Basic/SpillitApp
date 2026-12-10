import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { EyeOff, Flag, Heart, MessageSquareDashed, ShieldAlert, Trophy, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { useErrorMessage } from '@/api/errors';
import {
  getGetQuestionQueryKey,
  useLikeWrittenAnswer,
  useUnlikeWrittenAnswer,
} from '@/api/generated/endpoints/questions/questions';
import type { Question, WrittenAnswer } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { EmptyView } from '@/components/StateView';
import { showToast } from '@/components/Toast';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { useTheme } from '@/theme';

import { applyLike, canLikeAnswers } from './write';

type Props = {
  question: Question;
};

/** Names listed in "hasn't answered yet"; the rest are summed up as "+N". */
const WAITING_NAMES = 4;

/**
 * Results of a WRITE question (PLAN.md §3.14): the written answers as cards with a "best answer" vote (one per
 * member, never for my own answer, only while the question is open), the best answer(s) highlighted once closed,
 * and report for other people's answers (flag button or long-press). Anonymous questions never carry an author.
 */
export function WriteResults({ question }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const questionKey = getGetQuestionQueryKey(question.groupId, question.id);
  const answers = question.writtenAnswers ?? [];
  const results = question.results;
  const likeable = canLikeAnswers(question);
  const closed = question.status === 'CLOSED';

  // Optimistic vote: patch the cached question, roll back on error, then take the server's question as the truth.
  const optimistic = {
    onMutate: async (vars: { id: string; qid: string; answerId?: string }) => {
      await queryClient.cancelQueries({ queryKey: questionKey });
      const prev = queryClient.getQueryData<Question>(questionKey);
      // The quick game shows the question from the game state — seed the question cache so the patch is visible there too.
      queryClient.setQueryData<Question>(questionKey, applyLike(prev ?? question, vars.answerId ?? null));
      return { prev };
    },
    onError: (err: unknown, _vars: unknown, ctx: { prev: Question | undefined } | undefined) => {
      if (ctx?.prev) queryClient.setQueryData<Question>(questionKey, ctx.prev);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      showToast(errorMessage(err));
      void queryClient.invalidateQueries({ queryKey: questionKey });
    },
    onSuccess: (q: Question) => {
      queryClient.setQueryData<Question>(questionKey, q);
    },
  };
  const like = useLikeWrittenAnswer({ mutation: optimistic });
  const unlike = useUnlikeWrittenAnswer({ mutation: optimistic });
  const busy = like.isPending || unlike.isPending;

  const toggle = (answer: WrittenAnswer) => {
    if (busy) return;
    void Haptics.selectionAsync();
    if (answer.likedByMe) unlike.mutate({ id: question.groupId, qid: question.id });
    else
      like.mutate({
        id: question.groupId,
        qid: question.id,
        answerId: answer.id,
      });
  };

  const hidden = !!results?.hidden;
  // Who hasn't written yet (only while open — the full list + nudge sit behind the "X of Y answered" chip above).
  const waiting = !closed ? (results?.notAnswered ?? []) : [];
  const waitingNames =
    waiting.length > WAITING_NAMES
      ? `${waiting
          .slice(0, WAITING_NAMES)
          .map((m) => m.nickname)
          .join(', ')} +${waiting.length - WAITING_NAMES}`
      : waiting.map((m) => m.nickname).join(', ');

  return (
    <View style={styles.wrap}>
      {hidden && results ? (
        <Card tone="sunSoft" borderTone="sun" style={styles.hidden}>
          <IconTile icon={EyeOff} hue="sun" tone="solid" size={56} />
          <AppText variant="heading" center>
            {t('question.results.hidden', { count: results.minVotesToShow })}
          </AppText>
        </Card>
      ) : null}

      {!hidden && answers.length > 0 && likeable ? (
        <AppText variant="label" color="primaryText" center>
          {t('write.results.pickBest')}
        </AppText>
      ) : null}

      {answers.map((a) => (
        <Animated.View key={a.id} layout={LinearTransition.springify()}>
          <AnswerCard
            answer={a}
            anonymous={question.isAnonymous}
            closed={closed}
            canLike={likeable && !a.isMine && !a.removed}
            onLike={() => toggle(a)}
            onReport={
              a.isMine || a.removed
                ? undefined
                : () =>
                    setReportTarget({
                      type: 'ANSWER',
                      id: a.id,
                      name: a.author?.nickname,
                    })
            }
          />
        </Animated.View>
      ))}

      {!hidden && answers.length === 0 && question.writtenAnswers ? (
        <EmptyView compact icon={MessageSquareDashed} hue="sky" title={t('write.results.empty')} />
      ) : null}

      {waiting.length > 0 ? (
        <AppText variant="caption" center>
          {t('write.results.waitingFor', { names: waitingNames })}
        </AppText>
      ) : null}

      {question.isAnonymous && !hidden && answers.length > 0 ? (
        <AppText variant="caption" center>
          {t('write.results.anonymousNote')}
        </AppText>
      ) : null}

      <ReportSheet
        key={reportTarget?.id ?? 'none'}
        groupId={question.groupId}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />
    </View>
  );
}

type CardProps = {
  answer: WrittenAnswer;
  anonymous: boolean;
  closed: boolean;
  canLike: boolean;
  onLike: () => void;
  /** Undefined for my own and removed answers. */
  onReport?: () => void;
};

function AnswerCard({ answer, anonymous, closed, canLike, onLike, onReport }: CardProps) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const best = closed && answer.isBest && !answer.removed;
  const name = answer.author?.nickname ?? (anonymous ? t('write.anonymous') : t('write.formerMember'));
  const likeColor = answer.likedByMe ? colors.pinkText : colors.textMuted;
  const likesLabel = t('write.results.likes', { count: answer.likes });

  return (
    <Pressable
      accessibilityRole={onReport ? 'button' : undefined}
      accessibilityHint={onReport ? t('write.results.reportHint') : undefined}
      disabled={!onReport}
      onLongPress={onReport}
      delayLongPress={350}
      style={[
        styles.card,
        {
          backgroundColor: best ? colors.sunSoft : answer.isMine ? colors.primarySoft : colors.surface,
          borderColor: best ? colors.sun : answer.isMine ? colors.primary : colors.border,
          borderRadius: radii.card,
          boxShadow: best || answer.isMine ? undefined : shadows.card,
        },
      ]}
    >
      <View style={styles.head}>
        {answer.author ? (
          <Avatar uri={answer.author.avatarUrl} name={answer.author.nickname} size={36} ring="surface" />
        ) : (
          <IconTile icon={UserRound} hue="sky" size={36} />
        )}
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
          {name}
        </AppText>
        {best ? <Chip label={t('write.results.best')} hue="sun" tone="solid" icon={Trophy} /> : null}
        {answer.isMine ? <Chip label={t('write.results.mine')} hue="primary" tone="solid" /> : null}
      </View>

      {answer.removed || answer.text === null ? (
        <View style={styles.removed}>
          <Icon icon={ShieldAlert} size={16} color={colors.textMuted} />
          <AppText color="textMuted" style={styles.flex}>
            {t('write.results.removed')}
          </AppText>
        </View>
      ) : (
        <AppText variant="heading">{answer.text}</AppText>
      )}

      {answer.removed ? null : (
        <View style={styles.foot}>
          {canLike ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: answer.likedByMe }}
              accessibilityLabel={`${answer.likedByMe ? t('write.results.unlike') : t('write.results.like')}, ${likesLabel}`}
              hitSlop={10}
              onPress={onLike}
              style={({ pressed }) => [
                styles.like,
                {
                  backgroundColor: answer.likedByMe ? colors.pinkSoft : colors.surfaceAlt,
                  borderRadius: radii.pill,
                  transform: [{ scale: pressed ? 0.94 : 1 }],
                },
              ]}
            >
              <Heart
                size={18}
                color={likeColor}
                fill={answer.likedByMe ? likeColor : 'transparent'}
                strokeWidth={2.2}
              />
              <AppText variant="bodyStrong" style={{ color: likeColor }}>
                {answer.likes}
              </AppText>
            </Pressable>
          ) : (
            <View style={styles.likeStatic} accessible accessibilityLabel={likesLabel}>
              <Heart
                size={16}
                color={likeColor}
                fill={answer.likedByMe ? likeColor : 'transparent'}
                strokeWidth={2.2}
              />
              <AppText variant="bodyStrong" style={{ color: likeColor }}>
                {answer.likes}
              </AppText>
            </View>
          )}
          {onReport ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('write.results.report')}
              hitSlop={10}
              onPress={onReport}
              style={({ pressed }) => [styles.flag, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Icon icon={Flag} size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  hidden: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  card: {
    padding: 16,
    gap: 10,
    borderWidth: 1,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  removed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  like: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  likeStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  flag: {
    padding: 6,
  },
  flex: {
    flex: 1,
  },
});
