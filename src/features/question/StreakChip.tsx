import { Flame } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { useTheme } from '@/theme';

type Props = {
  streak: number;
};

/** My streak (flame) in this group (PLAN.md §3.3) — pops when it changes after a vote. */
export function StreakChip({ streak }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={t('question.streak', { count: streak })}
      style={[styles.chip, { backgroundColor: colors.sunSoft, borderColor: colors.sun, borderRadius: radii.pill }]}
    >
      <Animated.View key={streak} entering={ZoomIn.springify()} style={styles.row}>
        <Icon icon={Flame} size={16} color={colors.sunText} />
        <AppText variant="bodyStrong" color="sunText" style={styles.count}>
          {streak}
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 36,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  count: {
    fontVariant: ['tabular-nums'],
  },
});
