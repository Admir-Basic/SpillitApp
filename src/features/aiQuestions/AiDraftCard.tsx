import { useTranslation } from 'react-i18next';
import { StyleSheet, Switch, View } from 'react-native';

import type { AiDraftQuestion } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { useTheme } from '@/theme';

import { AI_TYPE_VISUALS } from './aiQuestions';

type Props = {
  question: AiDraftQuestion;
  index: number;
  kept: boolean;
  disabled?: boolean;
  onToggle: (key: string, kept: boolean) => void;
};

/** One drafted question in the review list: type, text, answers and a keep / drop switch. */
export function AiDraftCard({ question, index, kept, disabled, onToggle }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows, isDark } = useTheme();
  const visual = AI_TYPE_VISUALS[question.type];
  const options = question.options ?? [];
  const answers =
    options.length > 0
      ? null
      : question.type === 'PICK_ONE'
        ? t('aiQuestions.answers.PICK_ONE')
        : question.type === 'YES_NO'
          ? t('aiQuestions.answers.YES_NO')
          : question.type === 'WRITE'
            ? t('aiQuestions.answers.WRITE')
            : null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: kept ? colors.surface : colors.surfaceAlt,
          borderColor: kept ? colors.primary : colors.border,
          borderRadius: radii.card,
          boxShadow: kept ? shadows.card : undefined,
        },
      ]}
    >
      <View style={styles.head}>
        <Chip
          label={t(`aiQuestions.types.${question.type}`)}
          icon={visual.icon}
          hue={visual.hue}
          tone={kept ? 'soft' : 'neutral'}
        />
        <View style={styles.flex} />
        <AppText variant="label" color={kept ? 'primaryText' : 'textMuted'}>
          {kept ? t('aiQuestions.review.kept') : t('aiQuestions.review.dropped')}
        </AppText>
        <Switch
          accessibilityLabel={t('aiQuestions.review.keepLabel', { n: index + 1 })}
          value={kept}
          disabled={disabled}
          onValueChange={(v) => onToggle(question.key, v)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={kept ? (isDark ? colors.accent : colors.onDark) : isDark ? colors.textMuted : colors.surface}
        />
      </View>
      <AppText variant="heading" color={kept ? 'text' : 'textMuted'}>
        {question.text}
      </AppText>
      {options.length > 0 ? (
        <View style={styles.options}>
          {options.map((o, i) => (
            <View
              key={`${i}-${o}`}
              style={[styles.option, { backgroundColor: kept ? colors.surfaceAlt : colors.surface, borderRadius: radii.pill }]}
            >
              <AppText variant="caption" color={kept ? 'text' : 'textMuted'}>
                {o}
              </AppText>
            </View>
          ))}
        </View>
      ) : answers ? (
        <AppText variant="caption">{answers}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 10,
    borderWidth: 2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flex: {
    flex: 1,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
});
