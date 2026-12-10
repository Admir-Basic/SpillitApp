import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';

import { deleteMessage, sendMessage, toggleReaction } from '@/api/generated/endpoints/chat/chat';
import type { MemberLite } from '@/api/generated/model';
import { countNewMessage } from '@/features/realtime/handlers';
import { useAlertError } from '@/hooks/useAlertError';

import {
  addPendingMessage,
  type ChatItem,
  markMessageDeleted,
  PENDING_PREFIX,
  removeMessage,
  resolvePendingMessage,
  setMessageReactions,
  toggleMine,
} from './chatCache';
import type { PickedGif } from './GifPicker';

/** Send / react / delete for one question's chat — all patch the cache optimistically. */
export function useChatActions(groupId: string, questionId: string, me: MemberLite | null) {
  const queryClient = useQueryClient();
  const alertError = useAlertError();

  const send = async (input: { text?: string; gif?: PickedGif }, replyTo: ChatItem | null): Promise<boolean> => {
    const tempId = `${PENDING_PREFIX}${Crypto.randomUUID()}`;
    addPendingMessage(queryClient, groupId, questionId, {
      id: tempId,
      questionId,
      author: me,
      text: input.text ?? null,
      gif: input.gif
        ? { url: input.gif.url, provider: input.gif.provider, width: input.gif.width ?? null, height: input.gif.height ?? null }
        : null,
      replyTo: replyTo
        ? { id: replyTo.id, authorNickname: replyTo.author?.nickname ?? null, text: replyTo.text, hasGif: !!replyTo.gif }
        : null,
      reactions: [],
      deleted: false,
      createdAt: new Date().toISOString(),
    });
    try {
      const message = await sendMessage(groupId, questionId, {
        text: input.text,
        gif: input.gif,
        replyToId: replyTo?.id,
      });
      resolvePendingMessage(queryClient, groupId, questionId, tempId, message);
      countNewMessage(queryClient, groupId, questionId, message.id);
      return true;
    } catch (err) {
      removeMessage(queryClient, groupId, questionId, tempId);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      alertError(err);
      return false;
    }
  };

  const react = (item: ChatItem, emoji: string) => {
    void Haptics.selectionAsync();
    setMessageReactions(queryClient, groupId, questionId, item.id, (prev) => toggleMine(prev, emoji));
    toggleReaction(item.id, { emoji })
      .then((res) => setMessageReactions(queryClient, groupId, questionId, res.messageId, res.reactions))
      .catch((err: unknown) => {
        setMessageReactions(queryClient, groupId, questionId, item.id, (prev) => toggleMine(prev, emoji));
        alertError(err);
      });
  };

  const remove = async (item: ChatItem) => {
    try {
      await deleteMessage(item.id);
      markMessageDeleted(queryClient, groupId, questionId, item.id);
    } catch (err) {
      alertError(err);
    }
  };

  return { send, react, remove };
}
