import { CircleCheck, CircleHelp, MessageCircleQuestion } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { MemberLite, Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { IconTile } from '@/components/IconTile';

import { HOT_SEAT_ICON } from './QuickModePicker';

type BannerProps = {
  target: MemberLite;
  isMe: boolean;
  /** Lobby: bigger avatar + the longer explanation of the mode. */
  variant?: 'lobby' | 'round';
};

/** Who is in the hot seat (PLAN §3.8) + what I'm supposed to do: answer honestly (me) / guess (everyone else). */
export function HotSeatBanner({ target, isMe, variant = 'round' }: BannerProps) {
  const { t } = useTranslation();
  const lobby = variant === 'lobby';
  const title = t('quick.hotSeat.inSeat', { name: target.nickname });
  const body = lobby
    ? isMe
      ? t('quick.hotSeat.lobbyMe')
      : t('quick.hotSeat.lobbyOthers', { name: target.nickname })
    : isMe
      ? t('quick.hotSeat.meInSeat')
      : t('quick.hotSeat.guess', { name: target.nickname });

  return (
    <Card tone="pinkSoft" borderTone="pink" style={styles.banner}>
      <View style={styles.row} accessible accessibilityLabel={`${title}. ${body}`}>
        <Avatar uri={target.avatarUrl} name={target.nickname} size={lobby ? 64 : 48} ring="pink" />
        <View style={styles.flex}>
          <Chip label={t('quick.hotSeat.modeHotSeat')} hue="pink" tone="solid" icon={HOT_SEAT_ICON} />
          <AppText variant="heading" numberOfLines={2}>
            {title}
          </AppText>
          <AppText variant={lobby ? 'body' : 'bodyStrong'} color={lobby ? 'text' : 'pinkText'}>
            {body}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

/** What the person in the hot seat picked vs. what I picked on a CLOSED hot-seat question. */
export type HotSeatOutcome = 'me' | 'right' | 'wrong' | 'noVote' | 'noAnswer';

export function hotSeatOutcome(question: Question, myId: string | undefined): HotSeatOutcome | null {
  const seat = question.hotSeat;
  if (!seat || question.status !== 'CLOSED') return null;
  if (!seat.answer || seat.answer.length === 0) return 'noAnswer';
  if (seat.member.userId === myId) return 'me';
  if (!question.myAnswer) return 'noVote';
  return question.myAnswer.some((key) => seat.answer?.includes(key)) ? 'right' : 'wrong';
}

/** Result line above the bars: did I guess what the person in the hot seat said? Success / neutral, never "failure" red. */
export function HotSeatVerdict({ question, outcome }: { question: Question; outcome: HotSeatOutcome }) {
  const { t } = useTranslation();
  const seat = question.hotSeat;
  if (!seat) return null;
  const name = seat.member.nickname;
  const labels = new Map(question.options.map((o) => [o.key, o.label]));
  const answer = (seat.answer ?? []).map((key) => labels.get(key) ?? key).join(', ');

  const look = {
    right: {
      icon: CircleCheck,
      hue: 'accent',
      tone: 'accentSoft',
      border: 'accent',
      title: t('quick.hotSeat.verdictRight'),
      body: t('quick.hotSeat.verdictRightBody', { name }),
    },
    wrong: {
      icon: MessageCircleQuestion,
      hue: 'sky',
      tone: 'surfaceAlt',
      border: 'border',
      title: t('quick.hotSeat.verdictWrong'),
      body: t('quick.hotSeat.said', { name, answer }),
    },
    noVote: {
      icon: MessageCircleQuestion,
      hue: 'sky',
      tone: 'surfaceAlt',
      border: 'border',
      title: t('quick.hotSeat.said', { name, answer }),
      body: null,
    },
    me: {
      icon: HOT_SEAT_ICON,
      hue: 'pink',
      tone: 'pinkSoft',
      border: 'pink',
      title: t('quick.hotSeat.verdictMe', { answer }),
      body: t('quick.hotSeat.verdictMeBody'),
    },
    noAnswer: {
      icon: CircleHelp,
      hue: 'sun',
      tone: 'sunSoft',
      border: 'sun',
      title: t('quick.hotSeat.verdictNoAnswer', { name }),
      body: t('quick.hotSeat.verdictNoAnswerBody'),
    },
  } as const;
  const v = look[outcome];

  return (
    <Card tone={v.tone} borderTone={v.border} style={styles.banner}>
      <View style={styles.row} accessibilityLiveRegion="polite">
        <IconTile icon={v.icon} hue={v.hue} tone="solid" size={44} />
        <View style={styles.flex}>
          <AppText variant="heading">{v.title}</AppText>
          {v.body ? <AppText>{v.body}</AppText> : null}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  banner: {
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flex: {
    flex: 1,
    gap: 4,
  },
});
