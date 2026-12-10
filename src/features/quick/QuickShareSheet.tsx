import { Crown, Handshake, Trophy } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { QuickGameState, QuickSummary } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { QUICK_ICON } from '@/features/packs/packVisuals';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { linearGradient, onGradient, useTheme } from '@/theme';

import { rankKnowsBest } from './KnowsBestCard';
import { HOT_SEAT_ICON } from './QuickModePicker';

/** Hot seat: players listed in the "who knows them best" leaderboard on the card. */
const MAX_KNOWERS = 5;

/** Questions listed on the card; the rest is summed up as "+N more". */
const MAX_QUESTIONS = 5;
const MAX_QUESTIONS_HOT_SEAT = 3;

type CardProps = {
  game: QuickGameState;
  summary: QuickSummary;
  groupName: string;
};

/** Summary card for sharing: group, pack, the two highlights and the winners per question — names only, no voters. */
function QuickShareCard({ game, summary, groupName }: CardProps) {
  const { t } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const fg = onGradient(gradients.primary);
  const hotSeat = game.mode === 'HOT_SEAT';
  // The leaderboard takes room on a hot-seat card → fewer questions.
  const shown = summary.questions.filter((q) => q.totalVotes > 0).slice(0, hotSeat ? MAX_QUESTIONS_HOT_SEAT : MAX_QUESTIONS);
  const more = summary.questions.length - shown.length;
  const knowers = hotSeat ? rankKnowsBest(summary.knowsBest ?? []).slice(0, MAX_KNOWERS) : [];

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.card }]}>
      <View
        style={[
          styles.hero,
          { backgroundColor: colors.primary, backgroundImage: linearGradient(gradients.primary, 150), borderRadius: radii.card },
        ]}
      >
        <AppText variant="label" numberOfLines={1} style={{ color: fg }}>
          {groupName}
        </AppText>
        <View style={styles.tags}>
          <Chip label={t('quick.title')} hue="sun" tone="solid" icon={QUICK_ICON} />
          {hotSeat ? <Chip label={t('quick.hotSeat.modeHotSeat')} hue="accent" tone="solid" icon={HOT_SEAT_ICON} /> : null}
          <Chip label={`${game.pack.emoji ?? ''} ${game.pack.name}`.trim()} hue="pink" tone="solid" />
        </View>
        <AppText variant="title" style={{ color: fg }}>
          {hotSeat && game.target
            ? t('quick.hotSeat.shareTitle', { name: game.target.nickname })
            : t('quick.summary.shareTitle', { count: summary.questions.length })}
        </AppText>
      </View>

      {knowers.length > 0 ? (
        <View style={styles.lines}>
          <AppText variant="heading">
            {game.target ? t('quick.hotSeat.knowsBestTitle', { name: game.target.nickname }) : t('quick.hotSeat.knowsBestGenericTitle')}
          </AppText>
          {knowers.map((row) => (
            <View key={row.member.userId} style={styles.line}>
              {row.leader ? (
                <Icon icon={Trophy} size={18} color={colors.sunText} />
              ) : (
                <AppText variant="label" style={styles.rank}>
                  {row.rank}.
                </AppText>
              )}
              <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
                {row.member.nickname}
              </AppText>
              <AppText variant="bodyStrong" color={row.leader ? 'sunText' : 'text'}>
                {t('quick.hotSeat.score', { matches: row.matches, total: row.total })}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}

      {!hotSeat && (summary.mostPicked || summary.mostInSync) ? (
        <View style={styles.lines}>
          {summary.mostPicked ? (
            <View style={styles.line}>
              <Icon icon={Crown} size={18} color={colors.pinkText} />
              <AppText variant="bodyStrong" style={styles.flex}>
                {t('quick.summary.mostPicked')}: {summary.mostPicked.member.nickname}
              </AppText>
            </View>
          ) : null}
          {summary.mostInSync ? (
            <View style={styles.line}>
              <Icon icon={Handshake} size={18} color={colors.skyText} />
              <AppText variant="bodyStrong" style={styles.flex}>
                {t('quick.summary.mostInSync')}: {summary.mostInSync.member.nickname}
              </AppText>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.lines}>
        {shown.map((q) => (
          <View key={q.questionId} style={styles.question}>
            <AppText variant="caption" numberOfLines={2}>
              {q.index + 1}. {q.text}
            </AppText>
            <AppText variant="label" color="highlight" numberOfLines={1}>
              {q.winnerLabels.length > 0 ? t('quick.summary.winner', { name: q.winnerLabels.join(', ') }) : t('quick.summary.tie')}
            </AppText>
          </View>
        ))}
        {more > 0 ? (
          <AppText variant="caption" center>
            {t('quick.summary.moreQuestions', { count: more })}
          </AppText>
        ) : null}
      </View>

      <View style={styles.footer}>
        <ShareWordmark color={colors.highlight} />
        <AppText variant="caption">{t('quick.recent.players', { count: game.playersCount })}</AppText>
      </View>
    </View>
  );
}

type SheetProps = CardProps & {
  visible: boolean;
  onClose: () => void;
};

/** Preview of the summary card + "Share" → image to the system share sheet. */
export function QuickShareSheet({ visible, onClose, ...card }: SheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const cardRef = useRef<ShareTarget>(null);
  const { share, sharing } = useShareImage();

  return (
    <Sheet visible={visible} onClose={onClose} title={t('quick.summary.shareSheetTitle')}>
      <ScrollView style={styles.preview}>
        {/* Captured as the image: padded on the app background so the card has a margin. */}
        <View ref={cardRef} collapsable={false} style={[styles.capture, { backgroundColor: colors.bg }]}>
          <QuickShareCard {...card} />
        </View>
      </ScrollView>
      <PillButton
        label={t('share.cta')}
        loading={sharing}
        onPress={() => void share(cardRef, t('quick.summary.shareSheetTitle'))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    maxHeight: 460,
  },
  capture: {
    padding: 12,
  },
  card: {
    padding: 12,
    gap: 16,
    borderWidth: 1,
  },
  hero: {
    padding: 20,
    gap: 10,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  lines: {
    gap: 10,
    paddingHorizontal: 4,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  question: {
    gap: 2,
  },
  rank: {
    width: 18,
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
});
