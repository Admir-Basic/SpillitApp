import { StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

export function ToggleRow({ label, hint, value, onValueChange, disabled }: Props) {
  const { colors, isDark } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <AppText variant="bodyStrong">{label}</AppText>
        {hint ? <AppText variant="caption">{hint}</AppText> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={value ? (isDark ? colors.accent : colors.onDark) : isDark ? colors.textMuted : colors.surface}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
