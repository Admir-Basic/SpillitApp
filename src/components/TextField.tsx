import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = Omit<TextInputProps, 'style'> & {
  label?: string;
  /** Shows "n/max" under the field when maxLength is set. */
  showCounter?: boolean;
};

export function TextField({ label, showCounter = true, maxLength, value, onFocus, onBlur, ...rest }: Props) {
  const { colors, radii, fonts } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <TextInput
        {...rest}
        value={value}
        maxLength={maxLength}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: focused ? colors.primary : colors.border,
            borderRadius: radii.input,
            color: colors.text,
            fontFamily: fonts.bodySemiBold,
          },
          rest.multiline ? styles.multiline : null,
        ]}
      />
      {showCounter && maxLength ? (
        <AppText variant="caption" style={styles.counter}>
          {(value ?? '').length}/{maxLength}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  input: {
    minHeight: 56,
    paddingHorizontal: 18,
    fontSize: 18,
    borderWidth: 2,
  },
  /** Longer text (e.g. a support message): grows from ~5 lines, text starts top-left on Android too. */
  multiline: {
    minHeight: 140,
    maxHeight: 280,
    paddingTop: 14,
    paddingBottom: 14,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  counter: {
    alignSelf: 'flex-end',
  },
});
