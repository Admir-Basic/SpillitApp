import { Clock, Moon, MoonStar, Sunrise, Sunset, Utensils } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import type { IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { useTimePicker } from '@/components/TimePicker';
import { useAppConfig } from '@/hooks/useAppConfig';
import { type Hue, useTheme } from '@/theme';

export const TIME_PRESETS = [
  { time: '09:00', key: 'morning', icon: Sunrise, hue: 'sun' },
  { time: '12:00', key: 'lunch', icon: Utensils, hue: 'accent' },
  { time: '18:00', key: 'afterWork', icon: Sunset, hue: 'sky' },
  { time: '20:00', key: 'evening', icon: Moon, hue: 'primary' },
  { time: '22:00', key: 'lateNight', icon: MoonStar, hue: 'pink' },
] as const satisfies readonly { time: string; key: string; icon: IconComponent; hue: Hue }[];

const CUSTOM = { icon: Clock, hue: 'accent' } as const satisfies { icon: IconComponent; hue: Hue };

type Props = {
  value: string;
  onChange: (hhmm: string) => void;
};

/**
 * Question time: 5 presets + custom time (PLAN.md §4.3 step 4). Each option has its own hue;
 * the selected one is filled with it and its text switches to the readable foreground (onColor).
 */
export function TimeStep({ value, onChange }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue: getHue, shadows } = useTheme();
  const { limits } = useAppConfig();
  const picker = useTimePicker(value, t('create.time.customTitle'), onChange);
  const isPreset = TIME_PRESETS.some((p) => p.time === value);

  const option = (
    key: string,
    icon: IconComponent,
    hue: Hue,
    label: string,
    sub: string,
    selected: boolean,
    onPress: () => void,
  ) => {
    const h = getHue(hue);
    const fg = selected ? h.on : colors.text;
    return (
      <Pressable
        key={key}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.option,
          {
            backgroundColor: selected ? h.fill : colors.surface,
            borderColor: selected ? h.fill : colors.border,
            borderRadius: radii.card,
            boxShadow: selected ? shadows.glow(h.fill) : shadows.card,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <IconTile icon={icon} hue={hue} size={44} background={selected ? colors.surface : undefined} />
        <AppText variant="heading" style={[styles.flex, { color: fg }]} numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="heading" style={{ color: selected ? h.on : colors.textMuted }}>
          {sub}
        </AppText>
        <View
          style={[
            styles.radio,
            { borderRadius: radii.pill, borderColor: selected ? h.on : colors.border },
          ]}
        >
          {selected ? <View style={[styles.radioDot, { backgroundColor: h.on, borderRadius: radii.pill }]} /> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      {TIME_PRESETS.map((p) =>
        option(p.key, p.icon, p.hue, t(`create.time.presets.${p.key}`), p.time, value === p.time, () =>
          onChange(p.time),
        ),
      )}
      {option('custom', CUSTOM.icon, CUSTOM.hue, t('create.time.custom'), isPreset ? '…' : value, !isPreset, picker.open)}
      {limits ? (
        <AppText variant="caption">{t('create.time.note', { count: limits.dailyTimeChangeCooldownDays })}</AppText>
      ) : null}
      {picker.element}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingLeft: 12,
    paddingRight: 16,
    paddingVertical: 12,
    borderWidth: 2,
  },
  flex: {
    flex: 1,
  },
  radio: {
    width: 22,
    height: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
  },
});
