import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { MessageCircleDashed } from 'lucide-react-native';
import { type ReactElement, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';

import { useSearchGifs } from '@/api/generated/endpoints/chat/chat';
import type { MemberLite, Question } from '@/api/generated/model';
import { AppText } from '@/components/AppText';
import { EmptyView, InlineError } from '@/components/StateView';
import { showToast } from '@/components/Toast';
import { ReportSheet, type ReportTarget } from '@/features/report/ReportSheet';
import { confirmAction } from '@/hooks/useAlertError';
import { useSessionStore } from '@/stores/session';
import { useTheme } from '@/theme';

import { ChatBubble } from './ChatBubble';
import { type ChatItem, flattenChat, useChatMessages } from './chatCache';
import { ChatComposer } from './ChatComposer';
import { GIF_PAGE, GifPicker, type PickedGif } from './GifPicker';
import { MessageActionsSheet } from './MessageActionsSheet';
import { useChatActions } from './useChatActions';

type Row = { kind: 'loader' } | { kind: 'msg'; item: ChatItem; showAuthor: boolean; mine: boolean };

type Props = {
  question: Question;
  /** Question card + results, rendered above the chat (scrolls with it). */
  header: ReactElement;
  myNickname: string;
  refreshing: boolean;
  onRefresh: () => void;
};

/** A new author "run" starts after a different author or a 5 min pause. */
const RUN_GAP_MS = 5 * 60_000;
const NEAR_BOTTOM_PX = 140;
/** Modal → modal / alert hand-off needs the first sheet to finish closing (iOS). */
const SHEET_HANDOFF_MS = 420;

function toRows(items: ChatItem[], hasMore: boolean, myId: string | undefined): Row[] {
  const rows: Row[] = hasMore ? [{ kind: 'loader' }] : [];
  items.forEach((item, i) => {
    const prev = items[i - 1];
    const sameRun =
      !!prev &&
      !prev.deleted &&
      prev.author?.userId === item.author?.userId &&
      Date.parse(item.createdAt) - Date.parse(prev.createdAt) < RUN_GAP_MS;
    rows.push({ kind: 'msg', item, showAuthor: !sameRun, mine: !!myId && item.author?.userId === myId });
  });
  return rows;
}

/**
 * Results screen body with the chat underneath (PLAN.md §4.5 D): one list, question + results as its
 * header, messages oldest → newest, composer pinned at the bottom (keyboard-aware).
 * Older messages load when you scroll up to the top of the chat (or tap "Load earlier").
 */
export function QuestionChat({ question, header, myNickname, refreshing, onRefresh }: Props) {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const headerHeight = useHeaderHeight();
  const groupId = question.groupId;
  const questionId = question.id;
  const unlocked = question.chatUnlocked;

  const myId = useSessionStore((s) => s.user?.id);
  const myAvatar = useSessionStore((s) => s.user?.avatarUrl ?? null);
  const me: MemberLite | null = myId ? { userId: myId, nickname: myNickname, avatarUrl: myAvatar } : null;

  const chat = useChatMessages(groupId, questionId, unlocked);
  // Trending GIFs: tells us whether GIFs are enabled at all, and pre-warms the picker.
  const gifs = useSearchGifs({ limit: GIF_PAGE }, { query: { enabled: unlocked, staleTime: 10 * 60_000 } });
  const actions = useChatActions(groupId, questionId, me);

  const [replyTo, setReplyTo] = useState<ChatItem | null>(null);
  const [actionsFor, setActionsFor] = useState<ChatItem | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const listRef = useRef<FlatList<Row>>(null);
  const listHeaderHeight = useRef(0);
  const nearBottom = useRef(false);
  const lastScrollY = useRef(0);

  const items = flattenChat(chat.data);
  const rows = toRows(items, !!chat.hasNextPage, myId);
  const lastItem = items[items.length - 1];
  const lastId = lastItem?.id;
  const lastIsMinePending = !!lastItem?.pending;

  const scrollToEnd = () => setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);

  // New message at the bottom → follow it if I sent it or I'm already reading the bottom.
  useEffect(() => {
    if (!lastId) return;
    if (lastIsMinePending || nearBottom.current) scrollToEnd();
  }, [lastId, lastIsMinePending]);

  // Keyboard opens while reading the bottom → keep the latest message visible.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (nearBottom.current) scrollToEnd();
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 1600);
    return () => clearTimeout(timer);
  }, [highlightId]);

  const loadOlder = () => {
    if (chat.hasNextPage && !chat.isFetchingNextPage) void chat.fetchNextPage();
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const y = contentOffset.y;
    const scrollingUp = y < lastScrollY.current;
    lastScrollY.current = y;
    nearBottom.current = contentSize.height - (y + layoutMeasurement.height) < NEAR_BOTTOM_PX;
    // Scrolling up and reached the top of the chat (results card just out of view) → previous page.
    const top = listHeaderHeight.current;
    if (scrollingUp && y > top - 40 && y < top + 80) loadOlder();
  };

  const jumpTo = (messageId: string) => {
    const index = rows.findIndex((r) => r.kind === 'msg' && r.item.id === messageId);
    if (index < 0) return;
    setHighlightId(messageId);
    listRef.current?.scrollToIndex({ index, viewPosition: 0.4, animated: true });
  };

  const send = (input: { text?: string; gif?: PickedGif }) => {
    const reply = replyTo;
    setReplyTo(null);
    return actions.send(input, reply).then((ok) => {
      if (!ok && reply) setReplyTo(reply);
      return ok;
    });
  };

  const handOff = (fn: () => void) => {
    setActionsFor(null);
    setTimeout(fn, SHEET_HANDOFF_MS);
  };

  const openActions = (item: ChatItem) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActionsFor(item);
  };

  const renderEmpty = () => {
    if (!unlocked) return null;
    if (chat.isPending) return <ActivityIndicator style={styles.state} color={colors.highlight} />;
    if (chat.isError) {
      return (
        <View style={styles.state}>
          <InlineError error={chat.error} onRetry={() => void chat.refetch()} />
        </View>
      );
    }
    return <EmptyView compact icon={MessageCircleDashed} hue="pink" title={t('chat.empty')} />;
  };

  const actionsMine = !!actionsFor && actionsFor.author?.userId === myId;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <FlatList
        ref={listRef}
        data={unlocked ? rows : []}
        keyExtractor={(row) => (row.kind === 'loader' ? 'loader' : row.item.id)}
        extraData={`${highlightId ?? ''}:${chat.isFetchingNextPage}`}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
        onScroll={onScroll}
        scrollEventThrottle={64}
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
          setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.4 }), 250);
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.highlight} colors={[colors.primary]} />
        }
        ListHeaderComponent={
          <View
            style={styles.header}
            onLayout={(e) => {
              listHeaderHeight.current = e.nativeEvent.layout.height;
            }}
          >
            {header}
            {unlocked ? (
              <View style={styles.chatTitle}>
                <AppText variant="title">{t('chat.title')} 💬</AppText>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={renderEmpty() ?? undefined}
        renderItem={({ item: row }) =>
          row.kind === 'loader' ? (
            <Pressable
              accessibilityRole="button"
              onPress={loadOlder}
              disabled={chat.isFetchingNextPage}
              style={[styles.loader, { backgroundColor: colors.primarySoft, borderRadius: radii.pill }]}
            >
              {chat.isFetchingNextPage ? (
                <ActivityIndicator color={colors.highlight} />
              ) : (
                <AppText variant="label" color="primaryText">
                  {t('chat.loadEarlier')}
                </AppText>
              )}
            </Pressable>
          ) : (
            <ChatBubble
              item={row.item}
              mine={row.mine}
              showAuthor={row.showAuthor}
              highlighted={highlightId === row.item.id}
              onLongPress={openActions}
              onQuotePress={jumpTo}
              onToggleReaction={actions.react}
            />
          )
        }
      />

      {unlocked ? (
        <ChatComposer
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          gifEnabled={!!gifs.data?.enabled}
          onOpenGifs={() => setGifOpen(true)}
          onSend={(text) => send({ text })}
        />
      ) : null}

      <GifPicker
        visible={gifOpen}
        onClose={() => setGifOpen(false)}
        onPick={(gif) => {
          setGifOpen(false);
          void send({ gif });
        }}
      />

      <MessageActionsSheet
        message={actionsFor}
        mine={actionsMine}
        onClose={() => setActionsFor(null)}
        onReact={(emoji) => {
          if (actionsFor) actions.react(actionsFor, emoji);
          setActionsFor(null);
        }}
        onReply={() => {
          setReplyTo(actionsFor);
          setActionsFor(null);
        }}
        onCopy={() => {
          const text = actionsFor?.text;
          setActionsFor(null);
          if (text) void Clipboard.setStringAsync(text).then(() => showToast(t('common.copied')));
        }}
        onDelete={() => {
          const target = actionsFor;
          if (!target) return;
          handOff(() =>
            confirmAction({
              title: t('chat.deleteTitle'),
              message: t('chat.deleteBody'),
              confirmLabel: t('chat.deleteConfirm'),
              cancelLabel: t('common.cancel'),
              destructive: true,
              onConfirm: () => void actions.remove(target),
            }),
          );
        }}
        onReport={() => {
          const target = actionsFor;
          if (!target) return;
          handOff(() => setReportTarget({ type: 'MESSAGE', id: target.id }));
        }}
      />

      <ReportSheet
        key={reportTarget?.id ?? 'none'}
        groupId={groupId}
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  header: {
    paddingTop: 20,
    paddingHorizontal: 4,
    gap: 28,
  },
  chatTitle: {
    marginBottom: 4,
  },
  state: {
    paddingVertical: 28,
  },
  loader: {
    alignSelf: 'center',
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 12,
  },
});
