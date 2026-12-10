import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';

import type { Question } from '@/api/generated/model';
import { celebrate } from '@/components/Confetti';
import { useSessionStore } from '@/stores/session';

/** Questions already celebrated in this app session (re-opening the screen doesn't fire again). */
const celebrated = new Set<string>();

/** True when visible results name me among the winners (member option = me, or a pair / team that includes me). */
export function isMeWinner(question: Question, myId: string | undefined): boolean {
  const results = question.results;
  if (!myId || !results || results.hidden || results.totalVotes === 0) return false;
  const options = new Map(question.options.map((o) => [o.key, o]));
  return results.winnerKeys.some((key) => {
    const option = options.get(key);
    return option?.userId === myId || !!option?.members.some((m) => m.userId === myId);
  });
}

/**
 * Confetti + success haptic the first time the results show that I won (PLAN.md §4.5 D "winner gets a crown and a
 * short animation"). One line in the results view: `useWinnerCelebration(question)`.
 */
export function useWinnerCelebration(question: Question): void {
  const myId = useSessionStore((s) => s.user?.id);
  const won = isMeWinner(question, myId);
  const id = question.id;

  useEffect(() => {
    if (!won || celebrated.has(id)) return;
    celebrated.add(id);
    celebrate();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [won, id]);
}
