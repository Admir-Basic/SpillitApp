import { Feather, Flame, PartyPopper } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { QuestionTone } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import type { IconComponent } from '@/components/Icon';
import { IconTile } from '@/components/IconTile';
import { useAppConfig } from '@/hooks/useAppConfig';
import { type Hue, useTheme } from '@/theme';

export const DEFAULT_TONE: QuestionTone = 'NORMAL';

const OPTIONS = [
  { value: 'MILD', icon: Feather, hue: 'accent' },
  { value: 'NORMAL', icon: PartyPopper, hue: 'sky' },
  { value: 'SPICY', icon: Flame, hue: 'pink' },
] as const satisfies readonly { value: QuestionTone; icon: IconComponent; hue: Hue }[];

/** `features.groupTone` from GET /v1/config — the tone picker is hidden everywhere when it's `false`. */
export function useToneEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.groupTone !== false;
}

type Props = {
  value: QuestionTone;
  /** Omit for a read-only view (non-admins): only the current tone is shown. */
  onChange?: (value: QuestionTone) => void;
  disabled?: boolean;
};

/**
 * Group tone (PLAN §5.4): Mild / Normal / Spicy — which questions the free daily pool serves. Used in the create
 * wizard and in the group settings (admin); without `onChange` it just shows the current tone. Always followed by the
 * note that it only applies to the question of the day.
 */
export function TonePicker({ value, onChange, disabled }: Props) {
  const { t } = useTranslation();
  const { colors, radii, hue: getHue } = useTheme();
  const readOnly = !onChange;
  const options = readOnly ? OPTIONS.filter((o) => o.value === value) : OPTIONS;

  return (
    <View style={styles.wrap}>
      <View style={styles.wrap} accessibilityRole={readOnly ? undefined : 'radiogroup'}>
        {options.map((o) => {
          const selected = value === o.value;
          const h = getHue(o.hue);
          return (
            <Pressable
              key={o.value}
              accessibilityRole={readOnly ? 'text' : 'radio'}
              accessibilityState={readOnly ? undefined : { selected, disabled }}
              accessibilityLabel={`${t(`tone.${o.value}.label`)}. ${t(`tone.${o.value}.desc`)}`}
              disabled={readOnly || disabled}
              onPress={() => !selected && onChange?.(o.value)}
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor: selected ? h.soft : colors.surface,
                  borderColor: selected ? h.fill : colors.border,
                  borderRadius: radii.card,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              <IconTile icon={o.icon} hue={o.hue} tone={selected ? 'solid' : 'soft'} size={40} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{t(`tone.${o.value}.label`)}</AppText>
                <AppText variant="caption" color={selected ? 'text' : 'textMuted'}>
                  {t(`tone.${o.value}.desc`)}
                </AppText>
              </View>
              {readOnly ? null : (
                <View style={[styles.radio, { borderRadius: radii.pill, borderColor: selected ? h.text : colors.border }]}>
                  {selected ? <View style={[styles.radioDot, { backgroundColor: h.text, borderRadius: radii.pill }]} /> : null}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption">{t('tone.note')}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
