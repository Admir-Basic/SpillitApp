import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { GroupDetail } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { linearGradient, onGradient, useTheme } from '@/theme';

import { formatPeriod, isRecapFresh } from './format';

type Props = {
  group: GroupDetail;
  now: number;
};

export function openRecap(groupId: string, recapId: string) {
  router.push({ pathname: '/group/[id]/recap/[recapId]', params: { id: groupId, recapId } });
}

/** "Your monthly recap is ready" on top of the Voting tab for 7 days after the period ended (PLAN §3.4). */
export function RecapCard({ group, now }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const recap = group.latestRecap;
  if (!recap || !isRecapFresh(recap.periodEnd, now)) return null;
  const fg = onGradient(gradients.hot);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.primary,
          backgroundImage: linearGradient(gradients.hot),
          borderRadius: radii.card,
          boxShadow: shadows.glow(colors.pink),
        },
      ]}
    >
      <View style={styles.texts}>
        <AppText variant="heading" style={{ color: fg }}>
          {t('recap.card.title')}
        </AppText>
        <AppText variant="caption" style={{ color: fg }}>
          {formatPeriod(recap.periodStart, recap.periodEnd, i18n.language)}
        </AppText>
      </View>
      <PillButton size="sm" label={t('recap.card.cta')} onPress={() => openRecap(group.id, recap.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    gap: 14,
  },
  texts: {
    gap: 2,
  },
});
