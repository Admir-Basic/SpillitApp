import { Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { useTheme } from '@/theme';

import { pickShareAnswer } from './write';

/**
 * Body of the shared result image for a WRITE question: one answer — the best one once the question is closed,
 * otherwise my own. The author is named only on non-anonymous questions; nothing but the count without such an answer.
 */
export function WriteShareBody({ question }: { question: Question }) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const picked = pickShareAnswer(question);
  if (!picked) return null;
  const { answer, kind } = picked;
  const best = kind === 'best';

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: best ? colors.sunSoft : colors.primarySoft,
          borderColor: best ? colors.sun : colors.primary,
          borderRadius: radii.card,
        },
      ]}
    >
      {best ? (
        <Chip label={t('write.results.best')} hue="sun" tone="solid" icon={Trophy} />
      ) : (
        <Chip label={t('write.results.mine')} hue="primary" tone="solid" />
      )}
      <AppText variant="title">{answer.text}</AppText>
      {best && answer.author && !question.isAnonymous ? (
        <AppText variant="bodyStrong" color="textMuted">
          {answer.author.nickname}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    padding: 18,
    gap: 10,
    borderWidth: 1,
    marginHorizontal: 4,
  },
});
