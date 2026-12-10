import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { linearGradient, onGradient, useTheme } from '@/theme';

type Props = {
  /** Allowed lengths from the API (`questionCounts`, e.g. 5 / 10 / 15). */
  options: number[];
  value: number;
  onChange: (count: number) => void;
};

/** Segmented control for the round length. Selected = violet gradient with an onGradient label. */
export function CountPicker({ options, value, onChange }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const selectedFg = onGradient(gradients.primary);

  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.track, { backgroundColor: colors.surfaceAlt, borderRadius: radii.pill }]}
    >
      {options.map((count) => {
        const selected = count === value;
        return (
          <Pressable
            key={count}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, selected }}
            accessibilityLabel={t('quick.setup.countOption', { count })}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(count);
            }}
            style={[
              styles.segment,
              { borderRadius: radii.pill },
              selected && { backgroundColor: colors.primary, backgroundImage: linearGradient(gradients.primary) },
            ]}
          >
            <AppText variant="heading" style={{ color: selected ? selectedFg : colors.text }}>
              {count}
            </AppText>
            <AppText variant="label" style={{ color: selected ? selectedFg : colors.textMuted }}>
              {t('quick.setup.questionsUnit', { count })}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
});
