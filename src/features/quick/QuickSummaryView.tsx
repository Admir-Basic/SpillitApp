import { Crown, Handshake, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { MemberLite, QuickGameState, QuickSummary, QuickSummaryQuestion } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { AvatarStack } from '@/components/AvatarStack';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { listEntering } from '@/lib/motion';
import { type Hue, onColor, useTheme } from '@/theme';

import { GuestChip } from './GuestChip';
import { KnowsBestCard } from './KnowsBestCard';
import { QuickPackHero } from './QuickPackHero';

type Props = {
  game: QuickGameState;
  summary: QuickSummary;
  onShare: () => void;
  /** Admin only: back to the setup screen for another round. */
  onNewRound?: () => void;
  onBack: () => void;
};

/**
 * FINISHED: round summary (PLAN §3.7) — most picked member, most in sync with the group, every question with its
 * winner(s), answers per player. Anonymous questions never feed personal stats (the API leaves them out).
 * Hot seat (PLAN §3.8): the "who knows {name} best" leaderboard replaces the two highlights (every question is a
 * prediction about one person, so "most picked" / "in sync" say nothing there). Guests are tagged.
 */
export function QuickSummaryView({ game, summary, onShare, onNewRound, onBack }: Props) {
  const { t } = useTranslation();
  const played = summary.questions.length;
  const hotSeat = game.mode === 'HOT_SEAT';
  const guests = new Set(game.guestIds ?? []);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <QuickPackHero
        pack={game.pack}
        compact
        subtitle={[
          t('quick.summary.title'),
          t('quick.recent.questions', { count: played }),
          t('quick.recent.players', { count: game.playersCount }),
        ].join(' · ')}
      />

      {hotSeat ? (
        <KnowsBestCard gameId={game.id} target={game.target} rows={summary.knowsBest ?? []} guestIds={game.guestIds} />
      ) : null}

      {!hotSeat && (summary.mostPicked || summary.mostInSync) ? (
        <View style={styles.highlights}>
          {summary.mostPicked ? (
            <Highlight
              icon={Crown}
              hue="pink"
              title={t('quick.summary.mostPicked')}
              member={summary.mostPicked.member}
              detail={t('quick.summary.votes', { count: summary.mostPicked.count })}
            />
          ) : null}
          {summary.mostInSync ? (
            <Highlight
              icon={Handshake}
              hue="sky"
              title={t('quick.summary.mostInSync')}
              member={summary.mostInSync.member}
              detail={t('quick.summary.matches', { count: summary.mostInSync.matches })}
            />
          ) : null}
        </View>
      ) : null}

      <Card>
        <AppText variant="heading">{t('quick.summary.questions')}</AppText>
        {summary.questions.map((q, i) => (
          <Animated.View key={q.questionId} entering={listEntering(i)}>
            <QuestionRow question={q} />
          </Animated.View>
        ))}
      </Card>

      {summary.answersByPlayer.length > 0 ? (
        <Card>
          <AppText variant="heading">{t('quick.summary.answers')}</AppText>
          {summary.answersByPlayer.map((row) => (
            <View key={row.member.userId} style={styles.playerRow}>
              <Avatar uri={row.member.avatarUrl} name={row.member.nickname} size={36} ring="surface" />
              <View style={styles.playerName}>
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
                  {row.member.nickname}
                </AppText>
                {guests.has(row.member.userId) ? <GuestChip /> : null}
              </View>
              <AppText variant="label" color="primaryText">
                {t('quick.summary.answered', { answered: row.answers, total: played })}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      <View style={styles.actions}>
        <PillButton variant="primary" label={t('quick.summary.share')} onPress={onShare} />
        {onNewRound ? <PillButton label={t('quick.summary.newRound')} onPress={onNewRound} /> : null}
        <PillButton variant="ghost" label={t('quick.summary.backToGroup')} onPress={onBack} />
      </View>
    </ScrollView>
  );
}

function Highlight({
  icon,
  hue,
  title,
  member,
  detail,
}: {
  icon: LucideIcon;
  hue: Hue;
  title: string;
  member: MemberLite;
  detail: string;
}) {
  const { hue: getHue, radii } = useTheme();
  const h = getHue(hue);
  return (
    <View style={[styles.highlight, { backgroundColor: h.soft, borderColor: h.fill, borderRadius: radii.card }]}>
      <IconTile icon={icon} hue={hue} tone="solid" size={36} />
      <AppText variant="label" style={{ color: h.text }}>
        {title}
      </AppText>
      <Avatar uri={member.avatarUrl} name={member.nickname} size={56} ring={hue === 'pink' ? 'pink' : 'sky'} />
      <AppText variant="heading" numberOfLines={1} center>
        {member.nickname}
      </AppText>
      <AppText variant="caption" center>
        {detail}
      </AppText>
    </View>
  );
}

/** "1  Who would … → 👑 Lejla" — the winner(s) only, never who voted for whom. */
function QuestionRow({ question }: { question: QuickSummaryQuestion }) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const winners = question.winnerLabels.join(', ');

  return (
    <View style={styles.qRow}>
      <View style={[styles.index, { backgroundColor: colors.primary, borderRadius: radii.pill }]}>
        <AppText variant="label" style={{ color: onColor(colors.primary) }}>
          {question.index + 1}
        </AppText>
      </View>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{question.text}</AppText>
        {question.totalVotes === 0 ? (
          <AppText variant="caption">{t('quick.summary.noVotes')}</AppText>
        ) : (
          <View style={styles.winner}>
            {question.winners.length > 0 ? (
              <AvatarStack members={question.winners} max={3} size={24} ring="surface" />
            ) : null}
            <AppText variant="label" color="highlight" numberOfLines={2} style={styles.flex}>
              {winners ? t('quick.summary.winner', { name: winners }) : t('quick.summary.tie')}
            </AppText>
          </View>
        )}
        {question.isAnonymous ? <Chip label={t('question.tags.anonymous')} hue="sky" tone="soft" /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  flex: {
    flex: 1,
  },
  highlights: {
    flexDirection: 'row',
    gap: 12,
  },
  highlight: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    padding: 14,
    borderWidth: 2,
  },
  qRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 4,
  },
  index: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  winner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playerName: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shrink: {
    flexShrink: 1,
  },
  actions: {
    gap: 12,
    marginTop: 4,
  },
});
