import { Image } from 'expo-image';
import { Clock } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { ReactionSummary } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { Avatar } from '@/components/Avatar';
import { Icon } from '@/components/Icon';
import { alpha, onColor, useTheme } from '@/theme';

import type { ChatItem } from './chatCache';

const AVATAR = 32;
const GIF_MAX_W = 220;
const GIF_MAX_H = 260;

type Props = {
  item: ChatItem;
  mine: boolean;
  /** First message of a run by the same author → avatar + nickname. */
  showAuthor: boolean;
  highlighted: boolean;
  onLongPress: (item: ChatItem) => void;
  onQuotePress: (messageId: string) => void;
  onToggleReaction: (item: ChatItem, emoji: string) => void;
};

function gifSize(width: number | null, height: number | null): { width: number; height: number } {
  if (!width || !height) return { width: GIF_MAX_W, height: GIF_MAX_W * 0.75 };
  const scale = Math.min(GIF_MAX_W / width, GIF_MAX_H / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function formatTime(iso: string, locale: string): string {
  try {
    return new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function Reactions({
  reactions,
  mine,
  onToggle,
}: {
  reactions: ReactionSummary[];
  mine: boolean;
  onToggle: (emoji: string) => void;
}) {
  const { colors, radii } = useTheme();
  if (reactions.length === 0) return null;
  return (
    <View style={[styles.reactions, mine && styles.reactionsMine]}>
      {reactions.map((r) => (
        <Pressable
          key={r.emoji}
          accessibilityRole="button"
          accessibilityState={{ selected: r.mine }}
          accessibilityLabel={`${r.emoji} ${r.count}`}
          onPress={() => onToggle(r.emoji)}
          hitSlop={4}
          style={({ pressed }) => [
            styles.reaction,
            {
              borderRadius: radii.pill,
              backgroundColor: r.mine ? colors.primarySoft : colors.surface,
              borderColor: r.mine ? colors.primary : colors.border,
              transform: [{ scale: pressed ? 0.9 : 1 }],
            },
          ]}
        >
          <Animated.Text key={r.count} entering={FadeIn.duration(150)} style={styles.reactionEmoji}>
            {r.emoji}
          </Animated.Text>
          <AppText variant="label" color={r.mine ? 'primaryText' : 'textMuted'}>
            {r.count}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * One chat message (PLAN.md §4.5 D): own messages on the right in deep violet (foreground via
 * onColor), others on a bordered surface with avatar.
 */
function ChatBubbleBase({ item, mine, showAuthor, highlighted, onLongPress, onQuotePress, onToggleReaction }: Props) {
  const { t, i18n } = useTranslation();
  const { colors, radii } = useTheme();
  const authorName = item.author?.nickname ?? t('chat.formerMember');
  const quote = item.replyTo;
  const bubbleBg = mine ? colors.primaryDeep : colors.surface;
  const textColor = mine ? onColor(bubbleBg) : colors.text;
  const metaColor = mine ? alpha(textColor, 0.8) : colors.textMuted;

  return (
    <View style={[styles.row, mine ? styles.rowMine : null, showAuthor ? styles.rowFirst : null]}>
      {!mine ? (
        <View style={styles.avatarCol}>
          {showAuthor ? <Avatar uri={item.author?.avatarUrl} name={authorName} size={AVATAR} ring="bg" /> : null}
        </View>
      ) : null}
      <View style={[styles.col, mine ? styles.colMine : null]}>
        {showAuthor && !mine ? (
          <AppText variant="label" numberOfLines={1} style={styles.author}>
            {authorName}
          </AppText>
        ) : null}
        <Pressable
          accessibilityRole="text"
          accessibilityHint={item.deleted || item.pending ? undefined : t('common.more')}
          disabled={item.deleted || item.pending}
          delayLongPress={280}
          onLongPress={() => onLongPress(item)}
          style={({ pressed }) => [
            styles.bubble,
            {
              backgroundColor: item.deleted ? 'transparent' : bubbleBg,
              borderColor: highlighted ? colors.highlight : item.deleted || !mine ? colors.border : bubbleBg,
              borderRadius: radii.input,
              opacity: item.pending ? 0.6 : pressed ? 0.85 : 1,
            },
            mine ? styles.bubbleMine : styles.bubbleOther,
          ]}
        >
          {item.deleted ? (
            <AppText variant="caption" style={styles.italic}>
              {t('chat.deleted')}
            </AppText>
          ) : (
            <>
              {quote ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onQuotePress(quote.id)}
                  style={[styles.quote, { borderLeftColor: mine ? colors.highlight : colors.pink, backgroundColor: colors.bg }]}
                >
                  <AppText variant="label" color={mine ? 'highlight' : 'pinkText'} numberOfLines={1}>
                    {quote.authorNickname ?? t('chat.formerMember')}
                  </AppText>
                  <AppText variant="caption" numberOfLines={2}>
                    {quote.text ?? (quote.hasGif ? t('chat.gifPreview') : t('chat.deleted'))}
                  </AppText>
                </Pressable>
              ) : null}
              {item.gif ? (
                <Image
                  source={{ uri: item.gif.url }}
                  style={[gifSize(item.gif.width, item.gif.height), { borderRadius: radii.input - 6 }]}
                  contentFit="cover"
                  autoplay
                  accessibilityLabel={t('chat.gifPreview')}
                />
              ) : null}
              {item.text ? (
                <AppText style={[styles.text, { color: textColor }]}>
                  {item.text}
                </AppText>
              ) : null}
              {item.pending ? (
                <View
                  accessible
                  accessibilityLabel={t('chat.sending')}
                  style={[styles.time, styles.pending, mine ? styles.timeMine : null]}
                >
                  <Icon icon={Clock} size={12} color={metaColor} strokeWidth={2.4} />
                </View>
              ) : (
                <AppText variant="caption" style={[styles.time, mine ? styles.timeMine : null, { color: metaColor }]}>
                  {formatTime(item.createdAt, i18n.language)}
                </AppText>
              )}
            </>
          )}
        </Pressable>
        {!item.deleted ? (
          <Reactions reactions={item.reactions} mine={mine} onToggle={(emoji) => onToggleReaction(item, emoji)} />
        ) : null}
      </View>
    </View>
  );
}

export const ChatBubble = memo(ChatBubbleBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  rowMine: {
    justifyContent: 'flex-end',
  },
  rowFirst: {
    marginTop: 14,
  },
  avatarCol: {
    width: AVATAR,
  },
  col: {
    maxWidth: '78%',
    alignItems: 'flex-start',
    gap: 4,
  },
  colMine: {
    alignItems: 'flex-end',
  },
  author: {
    marginLeft: 6,
  },
  bubble: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    borderWidth: 2,
  },
  bubbleMine: {
    borderBottomRightRadius: 6,
  },
  bubbleOther: {
    borderBottomLeftRadius: 6,
  },
  quote: {
    borderLeftWidth: 3,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  text: {
    fontSize: 16,
    lineHeight: 22,
  },
  italic: {
    fontStyle: 'italic',
  },
  time: {
    fontSize: 11,
    lineHeight: 14,
    alignSelf: 'flex-start',
  },
  timeMine: {
    alignSelf: 'flex-end',
  },
  pending: {
    height: 14,
    justifyContent: 'center',
  },
  reactions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  reactionsMine: {
    justifyContent: 'flex-end',
  },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1.5,
  },
  reactionEmoji: {
    fontSize: 14,
  },
});
