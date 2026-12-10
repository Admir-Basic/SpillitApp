import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { ShareWordmark } from '@/features/share/ShareWordmark';
import { type ShareTarget, useShareImage } from '@/features/share/shareImage';
import { pickShareAnswer } from '@/features/write/write';
import { WriteShareBody } from '@/features/write/WriteShareBody';
import { linearGradient, onGradient, useTheme } from '@/theme';

import { ResultBar } from './ResultBar';
import { TeamsResults } from './TeamsResults';

/** Bars on the card; the rest is summed up as "+N more". */
const MAX_BARS = 5;

const TYPE_TAGS = {
  DUEL_1V1: 'question.tags.duel',
  TEAM_2V2: 'question.tags.team2v2',
  TEAMS: 'question.tags.teams',
  WRITE: 'write.tag',
} as const;

/** Whether the results card may be shared: results visible to me and not withheld (anonymous below the minimum). */
export function canShareResults(q: Question): boolean {
  const visible =
    !!q.results && !q.results.hidden && q.results.totalVotes > 0 && (q.myAnswer !== null || q.status === 'CLOSED');
  // WRITE (PLAN §3.14): the card shows one answer — the best one once closed, otherwise mine; nothing to share without it.
  if (q.type === 'WRITE') return visible && pickShareAnswer(q) !== null;
  return visible;
}

type CardProps = {
  question: Question;
  groupName: string;
};

/**
 * Clean result card for sharing: group name, question, type chips, bars with percentages, winner crown, wordmark.
 * Same aggregate the results screen shows — voters are never drawn (and anonymous questions have none anyway).
 */
function ResultShareCard({ question, groupName }: CardProps) {
  const { t } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const results = question.results;
  if (!results) return null;
  const fg = onGradient(gradients.primary);
  const optionsByKey = new Map(question.options.map((o) => [o.key, o]));
  const shown = results.options.slice(0, MAX_BARS);
  const more = results.options.length - shown.length;
  const typeTag = question.type in TYPE_TAGS ? TYPE_TAGS[question.type as keyof typeof TYPE_TAGS] : null;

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
        {typeTag || question.isAnonymous || question.multiSelect || question.pack ? (
          <View style={styles.tags}>
            {typeTag ? <Chip label={t(typeTag)} hue="accent" tone="solid" /> : null}
            {question.isAnonymous ? <Chip label={t('question.tags.anonymous')} hue="sky" tone="solid" /> : null}
            {question.multiSelect ? <Chip label={t('question.tags.multi')} hue="sun" tone="solid" /> : null}
            {question.pack ? (
              <Chip label={`${question.pack.emoji ?? ''} ${question.pack.name}`.trim()} hue="pink" tone="solid" />
            ) : null}
          </View>
        ) : null}
        <AppText variant="title" style={{ color: fg }}>
          {question.text}
        </AppText>
      </View>

      {question.type === 'WRITE' ? (
        <WriteShareBody question={question} />
      ) : question.type === 'TEAMS' ? (
        <TeamsResults question={question} />
      ) : (
        <View style={styles.bars}>
          {shown.map((r, i) => (
            <ResultBar
              key={r.key}
              result={r}
              option={optionsByKey.get(r.key)}
              rank={i}
              winner={results.winnerKeys.includes(r.key)}
              showVoters={false}
            />
          ))}
          {more > 0 ? (
            <AppText variant="caption" center>
              {t('share.moreOptions', { count: more })}
            </AppText>
          ) : null}
        </View>
      )}

      <View style={styles.footer}>
        <ShareWordmark color={colors.highlight} />
        <AppText variant="caption">
          {question.type === 'WRITE'
            ? t('write.share.answers', { count: results.totalVotes })
            : t('share.votes', { count: results.totalVotes })}
        </AppText>
      </View>
    </View>
  );
}

type SheetProps = CardProps & {
  visible: boolean;
  onClose: () => void;
};

/** Preview of the result card + "Share" → image to the system share sheet. */
export function ShareResultSheet({ visible, onClose, question, groupName }: SheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const cardRef = useRef<ShareTarget>(null);
  const { share, sharing } = useShareImage();

  return (
    <Sheet visible={visible} onClose={onClose} title={t('share.resultsTitle')}>
      <ScrollView style={styles.preview} contentContainerStyle={styles.previewContent}>
        {/* Captured as the image: padded on the app background so the card has a margin. */}
        <View ref={cardRef} collapsable={false} style={[styles.capture, { backgroundColor: colors.bg }]}>
          <ResultShareCard question={question} groupName={groupName} />
        </View>
      </ScrollView>
      <PillButton
        label={t('share.cta')}
        loading={sharing}
        onPress={() => void share(cardRef, t('share.resultsTitle'))}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    maxHeight: 460,
  },
  previewContent: {
    flexGrow: 0,
  },
  capture: {
    padding: 12,
  },
  card: {
    padding: 12,
    gap: 18,
    borderWidth: 1,
  },
  hero: {
    padding: 20,
    gap: 12,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bars: {
    gap: 14,
    paddingHorizontal: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
});
