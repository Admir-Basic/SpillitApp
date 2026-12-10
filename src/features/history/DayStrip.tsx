import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { formatDay, parseYmd } from '@/lib/time';
import { linearGradient, onGradient, useTheme } from '@/theme';

type Props = {
  days: string[];
  today: string;
  selected: string;
  /** Days with a question I haven't answered. */
  missed: Set<string>;
  onSelect: (day: string) => void;
};

/** Horizontal day strip (PLAN.md §4.5 History). Oldest left, today right. */
export function DayStrip({ days, today, selected, missed, onSelect }: Props) {
  const { i18n } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const selectedFg = onGradient(gradients.primary);
  const scrollRef = useRef<ScrollViewInstance>(null);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
    >
      {days.map((day, i) => {
        const date = parseYmd(day);
        const prev = days[i - 1];
        const monthChanged = i === 0 || (prev !== undefined && parseYmd(prev).getUTCMonth() !== date.getUTCMonth());
        const isSelected = day === selected;
        const isToday = day === today;
        return (
          <View key={day} style={styles.col}>
            <AppText variant="label" style={styles.month}>
              {monthChanged ? formatDay(day, i18n.language, { weekday: undefined, day: undefined, month: 'short' }) : ' '}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={formatDay(day, i18n.language)}
              onPress={() => onSelect(day)}
              style={[
                styles.day,
                {
                  borderRadius: radii.input,
                  backgroundColor: isSelected ? colors.primary : colors.surface,
                  backgroundImage: isSelected ? linearGradient(gradients.primary) : undefined,
                  borderColor: isToday ? colors.highlight : colors.border,
                },
              ]}
            >
              <AppText
                variant="heading"
                style={{ color: isSelected ? selectedFg : isToday ? colors.highlight : colors.text }}
              >
                {date.getUTCDate()}
              </AppText>
              <View
                style={[
                  styles.dot,
                  { borderRadius: radii.pill, backgroundColor: missed.has(day) ? colors.pink : 'transparent' },
                ]}
              />
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 16,
    gap: 8,
  },
  col: {
    alignItems: 'center',
    gap: 4,
  },
  month: {
    textTransform: 'uppercase',
  },
  day: {
    width: 48,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 2,
  },
  dot: {
    width: 6,
    height: 6,
  },
});
