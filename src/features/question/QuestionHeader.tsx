import { Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { useRelativeTime } from '@/lib/time';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

type Props = {
  question: Question;
  now: number;
};

const TYPE_TAGS = {
  DUEL_1V1: 'question.tags.duel',
  TEAM_2V2: 'question.tags.team2v2',
  TEAMS: 'question.tags.teams',
  WRITE: 'write.tag',
} as const;

/**
 * Question card (PLAN.md §4.5 C, §12.4): a straight (never rotated) violet gradient card with large
 * contrast-safe text and solid colored type chips above it. Same look in both themes.
 */
export function QuestionHeader({ question, now }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const relative = useRelativeTime();
  const typeTag = question.type in TYPE_TAGS ? TYPE_TAGS[question.type as keyof typeof TYPE_TAGS] : null;
  const fg = onGradient(gradients.primary);
  const closed = question.status === 'CLOSED';
  const isBonus = question.slotKey.startsWith('BONUS:');
  const hasTags = !!question.ai || !!typeTag || question.isAnonymous || question.multiSelect || !!question.pack || closed || isBonus;

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.primary,
            backgroundImage: linearGradient(gradients.primary, 150),
            borderRadius: radii.card,
            boxShadow: shadows.glow(colors.primary),
          },
        ]}
      >
        {hasTags ? (
          <View style={styles.tags}>
            {isBonus ? <Chip label={t('question.tags.bonus')} hue="sun" tone="solid" /> : null}
            {/* AI-written question about the crew (PLAN §3.15): no author, just the tag. */}
            {question.ai ? <Chip label={t('aiQuestions.tag')} icon={Sparkles} hue="pink" tone="solid" /> : null}
            {typeTag ? <Chip label={t(typeTag)} hue="accent" tone="solid" /> : null}
            {question.isAnonymous ? <Chip label={t('question.tags.anonymous')} hue="sky" tone="solid" /> : null}
            {question.multiSelect ? <Chip label={t('question.tags.multi')} hue="sun" tone="solid" /> : null}
            {question.pack ? (
              <Chip label={`${question.pack.emoji ?? ''} ${question.pack.name}`.trim()} hue="pink" tone="solid" />
            ) : null}
            {closed ? (
              <View style={[styles.closedTag, { backgroundColor: alpha(fg, 0.18), borderRadius: radii.pill }]}>
                <AppText variant="label" style={{ color: fg }}>
                  {t('question.tags.closed')}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}
        <AppText variant="title" style={[styles.text, { color: fg }]}>
          {question.text}
        </AppText>
      </View>
      {question.ai ? (
        <AppText variant="caption" color="textMuted" center>
          {t('aiQuestions.writtenBy')}
        </AppText>
      ) : question.author ? (
        <AppText variant="caption" color="textMuted" center>
          🤔 {t('question.askedBy', { name: question.author.nickname })}
        </AppText>
      ) : null}
      {question.revealedBy && question.revealedAt ? (
        <AppText variant="caption" color="textMuted" center>
          👀 {t('question.revealedBy', { name: question.revealedBy.nickname, ago: relative(question.revealedAt, now) })}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 12,
  },
  card: {
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 16,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  closedTag: {
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  text: {
    fontSize: 28,
    lineHeight: 35,
  },
});
