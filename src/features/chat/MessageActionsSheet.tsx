import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { Sheet } from '@/components/Sheet';
import { useTheme } from '@/theme';

import type { ChatItem } from './chatCache';

export const QUICK_REACTIONS = ['😂', '🔥', '💀', '😮', '❤️', '👀'] as const;

type Props = {
  message: ChatItem | null;
  mine: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onReport: () => void;
};

/** Long-press menu: quick reaction bar + reply / copy / delete (own) / report (others). */
export function MessageActionsSheet({ message, mine, onClose, onReact, onReply, onCopy, onDelete, onReport }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const myReactions = new Set(message?.reactions.filter((r) => r.mine).map((r) => r.emoji) ?? []);

  return (
    <Sheet visible={message !== null} onClose={onClose}>
      {message?.text ? (
        <AppText variant="caption" numberOfLines={2} center>
          {message.text}
        </AppText>
      ) : null}
      <View style={[styles.reactions, { backgroundColor: colors.surfaceAlt, borderRadius: radii.pill }]}>
        {QUICK_REACTIONS.map((emoji) => {
          const active = myReactions.has(emoji);
          return (
            <Pressable
              key={emoji}
              accessibilityRole="button"
              accessibilityLabel={emoji}
              accessibilityState={{ selected: active }}
              onPress={() => onReact(emoji)}
              style={({ pressed }) => [
                styles.reaction,
                {
                  borderRadius: radii.pill,
                  backgroundColor: active ? colors.primarySoft : 'transparent',
                  borderWidth: 2,
                  borderColor: active ? colors.primary : 'transparent',
                  transform: [{ scale: pressed ? 1.25 : 1 }],
                },
              ]}
            >
              <Text style={styles.reactionEmoji}>{emoji}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.actions}>
        <PillButton variant="primary" label={t('chat.actions.reply')} onPress={onReply} />
        {message?.text ? <PillButton variant="soft" label={t('chat.actions.copy')} onPress={onCopy} /> : null}
        {mine ? (
          <PillButton variant="danger" label={t('chat.actions.delete')} onPress={onDelete} />
        ) : (
          <PillButton variant="ghost" label={t('chat.actions.report')} onPress={onReport} />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  reactions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 6,
  },
  reaction: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionEmoji: {
    fontSize: 28,
  },
  actions: {
    gap: 10,
  },
});
