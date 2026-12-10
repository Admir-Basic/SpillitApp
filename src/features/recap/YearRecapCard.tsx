import { CalendarHeart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { IconTile } from '@/components/IconTile';
import { PillButton } from '@/components/PillButton';
import { alpha, linearGradient, onGradient, useTheme } from '@/theme';

import { isYearRecapFresh, openYearRecap, useGroupYearRecaps } from './yearRecap';

type Props = {
  groupId: string;
  now: number;
};

/**
 * "<year> in review is here" — the newest year recap, loud (hot gradient), for 30 days after it was created
 * (PLAN §3.16). Shown on the Voting tab and on top of the recaps in the Info tab. Nothing while the flag is off.
 */
export function YearRecapCard({ groupId, now }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients, shadows } = useTheme();
  const { items } = useGroupYearRecaps(groupId);
  const recap = items[0];
  if (!recap || !isYearRecapFresh(recap.createdAt, now)) return null;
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
      <View style={styles.row}>
        <IconTile icon={CalendarHeart} size={48} background={alpha(fg, 0.18)} color={fg} />
        <View style={styles.texts}>
          <AppText variant="heading" style={{ color: fg }}>
            {t('yearRecap.card.title', { year: recap.year })}
          </AppText>
          <AppText variant="caption" style={{ color: fg }}>
            {t('yearRecap.card.body')}
          </AppText>
        </View>
      </View>
      <PillButton size="sm" label={t('yearRecap.card.cta')} onPress={() => openYearRecap(groupId, recap.id)} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    gap: 14,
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
