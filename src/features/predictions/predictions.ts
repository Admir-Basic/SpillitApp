import type { Question, QuestionOption } from '@/api/generated/model';
import { useAppConfig } from '@/hooks/useAppConfig';

/** `features.predictions` from GET /v1/config — "Predict the outcome" (PLAN §3.9) is hidden when it's `false`. */
export function usePredictionsEnabled(): boolean {
  const { config } = useAppConfig();
  return config?.features.predictions !== false;
}

/** Coins per correct prediction (`rewards.predictionHit`); `null` until the config is loaded. */
export function usePredictionReward(): number | null {
  const { config } = useAppConfig();
  const reward = config?.rewards.predictionHit;
  return typeof reward === 'number' && reward > 0 ? reward : null;
}

/**
 * `pending` = voting still open · `settling` = closed, the worker hasn't scored it yet · `hit` / `miss` ·
 * `void` = scored without a result (no votes, or a withheld anonymous aggregate) — no reward.
 */
export type PredictionState = 'pending' | 'settling' | 'hit' | 'miss' | 'void';

/** State of my prediction on a question, or `null` when I didn't make one. */
export function predictionState(question: Question): PredictionState | null {
  if (!question.myPrediction) return null;
  if (question.status !== 'CLOSED') return 'pending';
  if (!question.predictionSettled) return 'settling';
  if (question.predictionCorrect === true) return 'hit';
  if (question.predictionCorrect === false) return 'miss';
  return 'void';
}

/** A closed question whose prediction is still being scored → keep polling until the worker settles it. */
export function isPredictionSettling(question: Question | undefined): boolean {
  return !!question && predictionState(question) === 'settling';
}

/** The option I predicted (label / emoji / avatar), if it still exists on the question. */
export function predictedOption(question: Question): QuestionOption | undefined {
  return question.options.find((o) => o.key === question.myPrediction);
}
