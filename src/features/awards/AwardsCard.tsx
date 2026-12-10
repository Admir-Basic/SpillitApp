import { ChevronRight, Trophy } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { PressableScale } from '@/components/PressableScale';
import { formatPeriod } from '@/features/recap/format';
import { useTheme } from '@/theme';

import { isAwardsFresh, openAwards, useAwardsEnabled } from './awards';

type Props = {
  group: GroupDetail;
  now: number;
};

/**
 * "This week's awards are in" on top of the Voting tab while the latest awards are fresh (PLAN §3.10).
 * A calm sun card — it sits right under the (louder, gradient) recap card when both are there.
 */
export function AwardsCard({ group, now }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const enabled = useAwardsEnabled();
  const awards = group.latestAwards;
  if (!enabled || !awards || !isAwardsFresh(awards.createdAt, now)) return null;
  const week = formatPeriod(awards.weekStart, awards.weekEnd, i18n.language);

  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${t('awards.card.title')}. ${week}`}
      accessibilityHint={t('awards.card.cta')}
      onPress={() => openAwards(group.id, awards.id)}
      style={[styles.card, { backgroundColor: colors.sunSoft, borderColor: colors.sun, borderRadius: radii.card }]}
    >
      <IconTile icon={Trophy} hue="sun" tone="solid" size={48} />
      <View style={styles.texts}>
        <AppText variant="heading">{t('awards.card.title')}</AppText>
        <AppText variant="caption" color="text">
          {week}
        </AppText>
      </View>
      <Icon icon={ChevronRight} size={22} color={colors.sunText} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderWidth: 1,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
