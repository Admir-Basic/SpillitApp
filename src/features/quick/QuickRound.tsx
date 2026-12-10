import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Check, Hourglass } from 'lucide-react-native';
import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInRight } from 'react-native-reanimated';

import { getErrorCode } from '@/api/errors';
import {
  getGetQuestionQueryKey,
  useAnswerQuestion,
  useGetQuestion,
} from '@/api/generated/endpoints/questions/questions';
import { getGetQuickGameQueryKey } from '@/api/generated/endpoints/quick/quick';
import type { MemberLite, Question, QuickGameState } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { Pulse } from '@/components/Pulse';
import { LoadingView } from '@/components/StateView';
import { showToast } from '@/components/Toast';
import { QuestionHeader } from '@/features/question/QuestionHeader';
import { ResultsView } from '@/features/question/ResultsView';
import { VoteView } from '@/features/question/VoteView';
import { useNow } from '@/lib/time';
import { useSessionStore } from '@/stores/session';
import { onColor, useTheme } from '@/theme';

import { GuestChip } from './GuestChip';
import { HotSeatBanner, hotSeatOutcome, HotSeatVerdict } from './HotSeatBanner';
import { QuickProgress } from './QuickProgress';
import type { QuickControls } from './useQuickControls';

type Props = {
  game: QuickGameState;
  /** `dataUpdatedAt` of the game query — the newer of game.current / the question cache is shown. */
  gameUpdatedAt: number;
  controls: QuickControls;
  refreshing: boolean;
  onRefresh: () => void;
};

/**
 * PLAYING (PLAN §3.7): progress, the question card and the normal vote UI (all question types) → after my vote
 * "waiting for the others" (who voted, never how) → CLOSED (everyone voted or the admin revealed): the normal results
 * view for everyone + "Next question" / "Finish" for the admin. No chat in quick mode.
 * Hot seat (PLAN §3.8): banner with who is in the hot seat, their answer tagged in the results + "did I guess it".
 */
export function QuickRound({ game, gameUpdatedAt, controls, refreshing, onRefresh }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const qc = useQueryClient();
  const now = useNow(60_000);
  const myId = useSessionStore((s) => s.user?.id);
  const current = game.current;
  const groupId = game.groupId;
  const gameKey = getGetQuickGameQueryKey(groupId, game.id);

  // My vote / rating land in the question cache (the shared vote + rating components write there); the game refetch
  // (quick:updated) carries the same question later — show whichever is newer. Never fetched on its own here.
  const cached = useGetQuestion(groupId, current?.id ?? '', { query: { enabled: false } });
  const q: Question | null =
    current && cached.data?.id === current.id && cached.dataUpdatedAt > gameUpdatedAt ? cached.data : current;

  const answer = useAnswerQuestion({
    mutation: {
      onSuccess: (res) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        qc.setQueryData(getGetQuestionQueryKey(groupId, res.id), res);
        qc.setQueryData<QuickGameState>(gameKey, (old) =>
          old && old.current?.id === res.id
            ? { ...old, current: res, answeredCount: res.answersCount, meJoined: true }
            : old,
        );
        // Voting joins me; the last vote closes the question → full state (players, status) from the API.
        void qc.invalidateQueries({ queryKey: gameKey });
        // +1 coin per answer up to `limits.quickCoinAnswersPerDay` (0 → no toast).
        if (res.coinsEarned) showToast(t('question.coinsEarned', { count: res.coinsEarned }));
      },
      onError: (err) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        const code = getErrorCode(err);
        if (code === 'ALREADY_ANSWERED' || code === 'QUESTION_CLOSED' || code === 'QUESTION_NOT_OPEN') {
          void qc.invalidateQueries({ queryKey: gameKey });
        }
      },
    },
  });

  // The reveal moment (everyone voted / the admin revealed): a firm haptic for everyone at the table.
  const seen = useRef<{ id: string; closed: boolean } | null>(null);
  const qid = q?.id;
  const closedNow = q?.status === 'CLOSED';
  // Hot seat: null until the question is CLOSED; "right" = I picked what the person in the hot seat picked.
  const outcome = q ? hotSeatOutcome(q, myId) : null;
  const guessedRight = outcome === 'right';
  useEffect(() => {
    if (!qid) return;
    const prev = seen.current;
    if (prev && prev.id === qid && !prev.closed && closedNow) {
      // One haptic per reveal: a success tick when I guessed the hot-seat answer, the firm tap otherwise.
      if (guessedRight) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
    seen.current = { id: qid, closed: closedNow };
  }, [qid, closedNow, guessedRight]);

  if (!q) return <LoadingView />;

  const closed = q.status === 'CLOSED';
  const voted = q.myAnswer !== null;
  const isLast = game.currentIndex + 1 >= game.questionCount;
  const votedLabel = t('quick.play.voted', { answered: q.answersCount, total: q.eligibleCount });
  const seat = q.hotSeat ?? null;
  const target = seat?.member ?? game.target ?? null;
  const targetIsMe = !!target && target.userId === myId;
  const answerBadge =
    seat?.answer && seat.answer.length > 0
      ? {
          keys: seat.answer,
          label: targetIsMe ? t('quick.hotSeat.myAnswerBadge') : t('quick.hotSeat.answerBadge', { name: seat.member.nickname }),
        }
      : undefined;
  const voteHint = seat
    ? targetIsMe
      ? t('quick.hotSeat.voteHintMe')
      : t('quick.hotSeat.voteHintGuess', { name: seat.member.nickname })
    : undefined;

  const body = closed ? (
    <Animated.View entering={FadeIn.duration(250)} style={styles.results}>
      {outcome ? <HotSeatVerdict question={q} outcome={outcome} /> : null}
      <ResultsView question={q} answerBadge={answerBadge} />
    </Animated.View>
  ) : voted ? (
    <WaitingCard question={q} players={game.players} guestIds={game.guestIds} />
  ) : (
    <View style={styles.vote}>
      {!game.meJoined ? (
        <AppText variant="caption" center>
          {t('quick.play.notJoined')}
        </AppText>
      ) : null}
      <VoteView
        question={q}
        submitting={answer.isPending}
        error={answer.error}
        hint={voteHint}
        onSubmit={(choice) => answer.mutate({ id: groupId, qid: q.id, data: { choice } })}
      />
    </View>
  );

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.highlight} colors={[colors.primary]} />
        }
      >
        <QuickProgress index={game.currentIndex} total={game.questionCount} trailing={closed ? undefined : votedLabel} />
        {target && (seat || game.mode === 'HOT_SEAT') ? <HotSeatBanner target={target} isMe={targetIsMe} /> : null}
        {/* Keyed by question: each new question slides in (Reanimated skips it with reduced motion). */}
        <Animated.View key={q.id} entering={FadeInRight.duration(260)} style={styles.question}>
          {/* "Revealed by" is always the host here (no reveal step in a quick game) — not worth a line. */}
          <QuestionHeader question={{ ...q, revealedBy: null }} now={now} />
          {body}
        </Animated.View>
      </ScrollView>

      <Footer
        canControl={game.canControl}
        closed={closed}
        voted={voted}
        isLast={isLast}
        controls={controls}
      />
    </View>
  );
}

function Footer({
  canControl,
  closed,
  voted,
  isLast,
  controls,
}: {
  canControl: boolean;
  closed: boolean;
  voted: boolean;
  isLast: boolean;
  controls: QuickControls;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  let content: ReactNode = null;
  if (canControl) {
    content = closed ? (
      <PillButton
        label={isLast ? t('quick.play.finish') : t('quick.play.next')}
        loading={controls.advancing}
        onPress={controls.next}
      />
    ) : (
      <PillButton
        variant={voted ? 'primary' : 'ghost'}
        size={voted ? 'md' : 'sm'}
        label={t('quick.play.reveal')}
        loading={controls.revealing}
        onPress={controls.reveal}
      />
    );
  } else if (closed) {
    content = (
      <View style={styles.waitRow} accessibilityLiveRegion="polite">
        <Pulse active scaleTo={1.08}>
          <IconTile icon={Hourglass} hue="sun" size={36} />
        </Pulse>
        <AppText variant="bodyStrong" style={styles.flex}>
          {isLast ? t('quick.play.waitingSummary') : t('quick.play.waitingNext')}
        </AppText>
      </View>
    );
  }

  if (!content) return null;
  return <View style={[styles.footer, { borderTopColor: colors.border }]}>{content}</View>;
}

/** After my vote: "waiting for the others" + who has voted (from `results.notAnswered` — never who picked what). */
function WaitingCard({
  question,
  players,
  guestIds,
}: {
  question: Question;
  players: MemberLite[];
  guestIds: string[] | undefined;
}) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const notAnswered = question.results ? new Set(question.results.notAnswered.map((m) => m.userId)) : null;
  const checkFg = onColor(colors.accent);
  const guests = new Set(guestIds ?? []);

  return (
    <Card tone="primarySoft" borderTone="primary" style={styles.waiting}>
      <View style={styles.waitRow}>
        <Pulse active scaleTo={1.08}>
          <IconTile icon={Hourglass} hue="primary" tone="solid" size={44} />
        </Pulse>
        <View style={styles.flex}>
          <AppText variant="heading" accessibilityLiveRegion="polite">
            {t('quick.play.waitingOthers')}
          </AppText>
          <AppText variant="bodyStrong" color="primaryText">
            {t('quick.play.voted', { answered: question.answersCount, total: question.eligibleCount })}
          </AppText>
        </View>
      </View>
      {notAnswered ? (
        <View style={styles.voters}>
          {players.map((p) => {
            const done = !notAnswered.has(p.userId);
            return (
              <View
                key={p.userId}
                style={styles.voter}
                accessible
                accessibilityLabel={[
                  `${p.nickname}: ${done ? t('quick.play.hasVoted') : t('quick.play.notVoted')}`,
                  guests.has(p.userId) ? t('quick.guests.chip') : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
              >
                <Avatar uri={p.avatarUrl} name={p.nickname} size={44} ring={done ? 'accent' : 'surface'} />
                {done ? (
                  <View style={[styles.check, { backgroundColor: colors.accent, borderColor: colors.primarySoft, borderRadius: radii.pill }]}>
                    <Icon icon={Check} size={12} color={checkFg} strokeWidth={3} />
                  </View>
                ) : null}
                <AppText variant="label" color={done ? 'text' : 'textMuted'} numberOfLines={1} center>
                  {p.nickname}
                </AppText>
                {guests.has(p.userId) ? <GuestChip centered /> : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 32,
    gap: 20,
  },
  question: {
    gap: 22,
  },
  vote: {
    gap: 10,
  },
  results: {
    gap: 16,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  waiting: {
    gap: 16,
  },
  waitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  voters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  voter: {
    width: 64,
    alignItems: 'center',
    gap: 4,
  },
  check: {
    position: 'absolute',
    top: 28,
    right: 6,
    width: 20,
    height: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
