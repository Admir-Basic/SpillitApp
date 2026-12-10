import { SendHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { onColor, useTheme } from '@/theme';

const TEXT_MAX = 4000;

type Props = {
  /** CLOSED ticket → no replies. */
  disabled: boolean;
  sending: boolean;
  /** Resolves false when sending failed (the text is put back). */
  onSend: (text: string) => Promise<boolean>;
};

/** Reply input for a support thread: multiline text + send. */
export function SupportComposer({ disabled, sending, onSend }: Props) {
  const { t } = useTranslation();
  const { colors, radii, fonts } = useTheme();
  const [text, setText] = useState('');
  const trimmed = text.trim();
  const canSend = !!trimmed && !disabled && !sending;

  const send = async () => {
    if (!canSend) return;
    setText('');
    const ok = await onSend(trimmed);
    if (!ok) setText((current) => (current ? current : trimmed));
  };

  return (
    <View style={[styles.wrap, { backgroundColor: colors.bg, borderTopColor: colors.border }]}>
      <TextInput
        value={text}
        onChangeText={setText}
        editable={!disabled}
        placeholder={t('support.thread.placeholder')}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        multiline
        maxLength={TEXT_MAX}
        style={[
          styles.input,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor: colors.border,
            color: colors.text,
            borderRadius: radii.input,
            fontFamily: fonts.body,
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('support.thread.send')}
        accessibilityState={{ disabled: !canSend, busy: sending }}
        disabled={!canSend}
        onPress={() => void send()}
        style={({ pressed }) => [
          styles.send,
          {
            backgroundColor: canSend ? colors.accent : colors.surfaceAlt,
            borderRadius: radii.pill,
            transform: [{ scale: pressed ? 0.9 : 1 }],
          },
        ]}
      >
        {sending ? (
          <ActivityIndicator color={colors.highlight} />
        ) : (
          <Icon icon={SendHorizontal} size={20} color={canSend ? onColor(colors.accent) : colors.textMuted} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 140,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 16,
    borderWidth: 1,
  },
  send: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
