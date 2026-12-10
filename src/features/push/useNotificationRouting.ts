import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { groupIdFromResponse } from './push';

/**
 * Tapping a notification with `data.groupId` opens that group — also on cold start
 * (getLastNotificationResponse). Join-request pushes open the Info tab; chat / nudge / reminder
 * pushes (`data.questionId`) open that question. Support replies (`type: 'support'`, `ticketId`)
 * open that ticket's thread. Recap pushes (`type: 'recap'`, `recapId`) open the recap stories; year recap
 * pushes (`type: 'yearRecap'`, `recapId`) open the year-in-review stories. Quick game pushes
 * (`type: 'quick'`, `gameId`) open the game screen (lobby). Weekly awards pushes (`type: 'awards'`, `awardId`) open
 * the awards screen. Photo challenge pushes (`type: 'photo'`, `challengeId`) open the challenge screen.
 * AI question pushes (kind `aiQuestions`, PLAN §3.15; `data.type: 'questions'`) only carry `groupId` → the group's
 * Voting tab, where the new questions wait as custom slots.
 */
export function useNotificationRouting(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const handled = new Set<string>();

    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const key = response.notification.request.identifier;
      if (handled.has(key)) return;
      handled.add(key);
      const data = response.notification.request.content.data as Record<string, unknown> | undefined;
      const type = data?.type;

      if (type === 'support') {
        const ticketId = data?.ticketId;
        if (typeof ticketId === 'string' && ticketId.length > 0) {
          router.push({ pathname: '/support/[id]', params: { id: ticketId } });
        } else {
          router.push('/support');
        }
        return;
      }

      const groupId = groupIdFromResponse(response);
      if (!groupId) return;
      router.push({
        pathname: '/group/[id]',
        params: type === 'joinRequest' ? { id: groupId, tab: 'info' } : { id: groupId },
      });
      // Chat / nudge / reminder pushes go straight to the question (group screen stays underneath).
      const questionId = data?.questionId;
      if ((type === 'chat' || type === 'question') && typeof questionId === 'string' && questionId.length > 0) {
        router.push({ pathname: '/group/[id]/question/[qid]', params: { id: groupId, qid: questionId } });
      }
      // Monthly recap ready (PLAN §3.4) → the stories screen on top of the group.
      const recapId = data?.recapId;
      if (type === 'recap' && typeof recapId === 'string' && recapId.length > 0) {
        router.push({ pathname: '/group/[id]/recap/[recapId]', params: { id: groupId, recapId } });
      }
      // Year in review ready (PLAN §3.16) → the same stories player on top of the group.
      if (type === 'yearRecap' && typeof recapId === 'string' && recapId.length > 0) {
        router.push({ pathname: '/group/[id]/year-recap/[recapId]', params: { id: groupId, recapId } });
      }
      // Weekly awards are in (PLAN §3.10) → the awards screen on top of the group.
      const awardId = data?.awardId;
      if (type === 'awards' && typeof awardId === 'string' && awardId.length > 0) {
        router.push({ pathname: '/group/[id]/awards/[awardId]', params: { id: groupId, awardId } });
      }
      // Quick game lobby opened by the admin (PLAN §3.7) → the game screen on top of the group.
      const gameId = data?.gameId;
      if (type === 'quick' && typeof gameId === 'string' && gameId.length > 0) {
        router.push({ pathname: '/group/[id]/quick/[gameId]', params: { id: groupId, gameId } });
      }
      // Photo challenge started / closed (PLAN §3.13) → the challenge screen on top of the group.
      const challengeId = data?.challengeId;
      if (type === 'photo' && typeof challengeId === 'string' && challengeId.length > 0) {
        router.push({ pathname: '/group/[id]/photo/[challengeId]', params: { id: groupId, challengeId } });
      }
    };

    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [enabled]);
}
