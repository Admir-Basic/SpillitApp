import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useGetAiQuestionsStatus } from '@/api/generated/endpoints/ai-questions/ai-questions';
import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PressableScale } from '@/components/PressableScale';
import { useFormatCoins } from '@/features/coins/format';
import { useTheme } from '@/theme';

import { AI_ICON, openAiQuestions, useAiQuestionsEnabled } from './aiQuestions';

type Props = {
  group: GroupDetail;
};

/**
 * Voting tab entry to "Questions about your crew" (PLAN §3.15), next to "Ask the group": the admin opens the
 * order flow; everyone else gets a short "only the admin can order" explanation (same pattern as the quick game
 * card). Renders nothing while the feature is off or the status is unknown.
 */
export function AiQuestionsCard({ group }: Props) {
  const { t } = useTranslation();
  const { colors, radii, shadows } = useTheme();
  const format = useFormatCoins();
  const enabled = useAiQuestionsEnabled() && group.isActive;
  const status = useGetAiQuestionsStatus(group.id, { query: { enabled, staleTime: 60_000 } });

  if (!enabled || !status.data?.enabled) return null;
  const { free, price, batchSize } = status.data;
  const isAdmin = group.me.role === 'ADMIN';
  const title = t('aiQuestions.title');
  const body = isAdmin
    ? free
      ? t('aiQuestions.card.adminFree', { count: batchSize })
      : t('aiQuestions.card.adminPaid', { count: batchSize, price: format(price) })
    : t('aiQuestions.card.memberBody');

  const content = (
    <View style={styles.row}>
      <IconTile icon={AI_ICON} hue="primary" size={52} />
      <View style={styles.texts}>
        <AppText variant="heading">{title}</AppText>
        <AppText variant="caption">{body}</AppText>
      </View>
      {isAdmin ? <Icon icon={ChevronRight} size={22} color={colors.primaryText} /> : null}
    </View>
  );

  const look = {
    backgroundColor: colors.surface,
    borderColor: isAdmin ? colors.primary : colors.border,
    borderRadius: radii.card,
    boxShadow: shadows.card,
  };

  if (!isAdmin) return <View style={[styles.card, look]}>{content}</View>;
  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      onPress={() => openAiQuestions(group.id)}
      style={[styles.card, look]}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderWidth: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
