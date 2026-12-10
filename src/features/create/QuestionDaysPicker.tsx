import { Briefcase, CalendarDays } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { QuestionDays } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon, type IconComponent } from '@/components/Icon';
import { type Hue, useTheme } from '@/theme';

const OPTIONS = [
  { value: 'EVERY_DAY', key: 'everyDay', icon: CalendarDays, hue: 'primary' },
  { value: 'WEEKDAYS', key: 'weekdays', icon: Briefcase, hue: 'sky' },
] as const satisfies readonly { value: QuestionDays; key: string; icon: IconComponent; hue: Hue }[];

type Props = {
  value: QuestionDays;
  onChange: (value: QuestionDays) => void;
  disabled?: boolean;
};

/** Every day vs. workdays only (Mon–Fri) — coworkers usually only hang out at work. Used in create + group settings. */
export function QuestionDaysPicker({ value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue: getHue } = useTheme();

  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {OPTIONS.map((o) => {
        const selected = value === o.value;
        const h = getHue(o.hue);
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => !selected && onChange(o.value)}
            style={({ pressed }) => [
              styles.option,
              {
                backgroundColor: selected ? h.fill : colors.surface,
                borderColor: selected ? h.fill : colors.border,
                borderRadius: radii.card,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              },
            ]}
          >
            <View style={styles.icon}>
              <Icon icon={o.icon} size={26} color={selected ? h.on : h.text} />
            </View>
            <AppText variant="bodyStrong" center style={{ color: selected ? h.on : colors.text }}>
              {t(`questionDays.${o.key}.label`)}
            </AppText>
            <AppText variant="caption" center style={{ color: selected ? h.on : colors.textMuted }}>
              {t(`questionDays.${o.key}.hint`)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  option: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderWidth: 2,
  },
  icon: {
    paddingVertical: 2,
  },
});
