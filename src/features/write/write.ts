/**
 * "Write your answer" questions (PLAN.md §3.14): `Question.type === 'WRITE'`, no options — everyone writes a short
 * text. Other answers (`writtenAnswers`) arrive only once I sent mine or the question is closed; each member has one
 * "best answer" vote for someone else's answer.
 */
import type { Question, WrittenAnswer } from '@/api/generated/model';

export function isWriteQuestion(question: Pick<Question, 'type'>): boolean {
  return question.type === 'WRITE';
}

/** I may vote for a best answer: I answered and the question is still open. */
export function canLikeAnswers(question: Question): boolean {
  return question.status === 'OPEN' && question.myAnswer !== null;
}

/**
 * Optimistic "best answer" vote: one vote per member per question, so liking `answerId` takes my vote off any other
 * answer; `null` = remove my vote.
 */
export function applyLike(question: Question, answerId: string | null): Question {
  if (!question.writtenAnswers) return question;
  return {
    ...question,
    writtenAnswers: question.writtenAnswers.map((a) => {
      const liked = a.id === answerId;
      if (a.likedByMe === liked) return a;
      return { ...a, likedByMe: liked, likes: Math.max(0, a.likes + (liked ? 1 : -1)) };
    }),
  };
}

export type ShareAnswer = { answer: WrittenAnswer; kind: 'best' | 'mine' };

/** The one answer drawn on the shared image: the best answer once closed, otherwise my own. */
export function pickShareAnswer(question: Question): ShareAnswer | null {
  const visible = (question.writtenAnswers ?? []).filter((a) => !a.removed && !!a.text);
  const best = question.status === 'CLOSED' ? visible.find((a) => a.isBest) : undefined;
  if (best) return { answer: best, kind: 'best' };
  const mine = visible.find((a) => a.isMine);
  return mine ? { answer: mine, kind: 'mine' } : null;
}
