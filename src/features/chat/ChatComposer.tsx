import { SendHorizontal, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';
import { onColor, useTheme } from '@/theme';

import type { ChatItem } from './chatCache';

const TEXT_MAX = 500;

type Props = {
  replyTo: ChatItem | null;
  onCancelReply: () => void;
  gifEnabled: boolean;
  onOpenGifs: () => void;
  /** Resolves false when sending failed (the text is put back). */
  onSend: (text: string) => Promise<boolean>;
};

/** Chat input: reply bar, GIF button, multiline text, send. */
export function ChatComposer({ replyTo, onCancelReply, gifEnabled, onOpenGifs, onSend }: Props) {
  const { t } = useTranslation();
  const { colors, radii, fonts } = useTheme();
  const [text, setText] = useState('');
  const trimmed = text.trim();

  const send = async () => {
    if (!trimmed) return;
    setText('');
    const ok = await onSend(trimmed);
    if (!ok) setText((current) => (current ? current : trimmed));
  };

  return (
    <View style={[styles.wrap, { backgroundColor: colors.bg, borderTopColor: colors.border }]}>
      {replyTo ? (
        <Animated.View
          entering={FadeInDown.duration(160)}
          exiting={FadeOutDown.duration(120)}
          style={[styles.reply, { backgroundColor: colors.pinkSoft, borderLeftColor: colors.pink, borderRadius: 10 }]}
        >
          <View style={styles.flex}>
            <AppText variant="label" color="pinkText" numberOfLines={1}>
              {t('chat.replyingTo', { name: replyTo.author?.nickname ?? t('chat.formerMember') })}
            </AppText>
            <AppText variant="caption" color="text" numberOfLines={1}>
              {replyTo.text ?? (replyTo.gif ? t('chat.gifPreview') : '')}
            </AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('chat.cancelReply')} hitSlop={10} onPress={onCancelReply}>
            <Icon icon={X} size={20} color={colors.textMuted} />
          </Pressable>
        </Animated.View>
      ) : null}
      <View style={styles.row}>
        {gifEnabled ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chat.gif')}
            onPress={onOpenGifs}
            style={({ pressed }) => [
              styles.gifBtn,
              { backgroundColor: colors.skySoft, borderColor: colors.sky, borderRadius: radii.pill, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.gifLabel, { color: colors.skyText, fontFamily: fonts.displayExtraBold }]}>{t('chat.gif')}</Text>
          </Pressable>
        ) : null}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('chat.placeholder')}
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
          accessibilityLabel={t('chat.send')}
          accessibilityState={{ disabled: !trimmed }}
          disabled={!trimmed}
          onPress={() => void send()}
          style={({ pressed }) => [
            styles.send,
            {
              backgroundColor: trimmed ? colors.accent : colors.surfaceAlt,
              borderRadius: radii.pill,
              transform: [{ scale: pressed ? 0.9 : 1 }],
            },
          ]}
        >
          <Icon icon={SendHorizontal} size={20} color={trimmed ? onColor(colors.accent) : colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  reply: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderLeftWidth: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  gifBtn: {
    height: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  gifLabel: {
    fontSize: 14,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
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
  flex: {
    flex: 1,
  },
});
