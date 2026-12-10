import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useTheme } from '@/theme';

type Props = {
  /** 0-based index of the current question. */
  index: number;
  total: number;
  /** Right side, e.g. "5/7 voted". */
  trailing?: string;
};

/** "3 / 10" + one segment per question: played = highlight, current = pink, upcoming = surfaceAlt. */
export function QuickProgress({ index, total, trailing }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const label = t('quick.play.progress', { current: index + 1, total });

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <AppText variant="heading" style={styles.flex}>
          {label}
        </AppText>
        {trailing ? (
          <AppText variant="label" color="primaryText" accessibilityLiveRegion="polite">
            {trailing}
          </AppText>
        ) : null}
      </View>
      <View
        style={styles.bar}
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: total, now: index + 1 }}
      >
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={[
              styles.segment,
              {
                borderRadius: radii.pill,
                backgroundColor: i < index ? colors.highlight : i === index ? colors.pink : colors.surfaceAlt,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 6,
  },
});
