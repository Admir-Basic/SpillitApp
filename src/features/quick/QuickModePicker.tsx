import * as Haptics from 'expo-haptics';
import { Armchair, Zap } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { QuickGameMode } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { linearGradient, onGradient, useTheme } from '@/theme';

/** Icon of the "Hot seat" mode everywhere (mode switch, banner, chips). */
export const HOT_SEAT_ICON = Armchair;

type Props = {
  value: QuickGameMode;
  onChange: (mode: QuickGameMode) => void;
};

const MODES = [
  { mode: 'CLASSIC', icon: Zap, label: 'quick.hotSeat.modeClassic' },
  { mode: 'HOT_SEAT', icon: HOT_SEAT_ICON, label: 'quick.hotSeat.modeHotSeat' },
] as const;

/** Segmented switch Classic / Hot seat (PLAN §3.8) — same look as the round-length picker. */
export function QuickModePicker({ value, onChange }: Props) {
  const { t } = useTranslation();
  const { colors, radii, gradients } = useTheme();
  const selectedFg = onGradient(gradients.primary);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('quick.hotSeat.modeLabel')}
      style={[styles.track, { backgroundColor: colors.surfaceAlt, borderRadius: radii.pill }]}
    >
      {MODES.map(({ mode, icon, label }) => {
        const selected = mode === value;
        const fg = selected ? selectedFg : colors.text;
        return (
          <Pressable
            key={mode}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, selected }}
            accessibilityLabel={t(label)}
            onPress={() => {
              if (selected) return;
              void Haptics.selectionAsync();
              onChange(mode);
            }}
            style={[
              styles.segment,
              { borderRadius: radii.pill },
              selected && { backgroundColor: colors.primary, backgroundImage: linearGradient(gradients.primary) },
            ]}
          >
            <Icon icon={icon} size={18} color={fg} />
            <AppText variant="bodyStrong" style={{ color: fg }} numberOfLines={1}>
              {t(label)}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
});
