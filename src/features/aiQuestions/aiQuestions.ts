/**
 * "Questions about your crew" (PLAN.md §3.15): the group admin orders a batch of AI-written questions about the
 * group, reviews the draft, and pays once on confirm. Everything is behind `features.aiQuestions === true`
 * (false when the server has no AI key) AND `status.enabled` from `GET /v1/groups/:id/ai-questions`.
 */
import type { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowLeftRight, ListChecks, PenLine, ThumbsUp, Users } from 'lucide-react-native';

import {
  getGetAiQuestionsStatusQueryKey,
  previewAiQuestions,
} from '@/api/generated/endpoints/ai-questions/ai-questions';
import type { AiQuestionsPreview, AiQuestionType } from '@/api/generated/model';
import type { IconComponent } from '@/components/Icon';
import { useAppConfig } from '@/hooks/useAppConfig';
import type { Hue } from '@/theme';

/** Same icon everywhere the feature or an AI-written question shows up. */
export { Sparkles as AI_ICON } from 'lucide-react-native';

export function useAiQuestionsEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.aiQuestions === true;
}

export function openAiQuestions(groupId: string): void {
  router.push({ pathname: '/group/[id]/ai-questions', params: { id: groupId } });
}

export function invalidateAiStatus(qc: QueryClient, groupId: string): void {
  void qc.invalidateQueries({ queryKey: getGetAiQuestionsStatusQueryKey(groupId) });
}

/**
 * Generating takes up to ~90 s on the server. The API client (expo/fetch) sets no timeout of its own, so the only
 * limit is this one — long enough for the slowest generation, short enough that the spinner can't hang forever.
 * An abort surfaces as a network error ("can't reach Spillit, try again"); nothing is charged before confirm.
 */
export const AI_PREVIEW_TIMEOUT_MS = 150_000;

export async function requestAiPreview(groupId: string): Promise<AiQuestionsPreview> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_PREVIEW_TIMEOUT_MS);
  try {
    return await previewAiQuestions(groupId, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export const AI_TYPE_VISUALS: Record<AiQuestionType, { icon: IconComponent; hue: Hue }> = {
  PICK_ONE: { icon: Users, hue: 'primary' },
  YES_NO: { icon: ThumbsUp, hue: 'sky' },
  OPTIONS: { icon: ListChecks, hue: 'pink' },
  WOULD_YOU_RATHER: { icon: ArrowLeftRight, hue: 'sun' },
  WRITE: { icon: PenLine, hue: 'accent' },
};
