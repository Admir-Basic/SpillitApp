/**
 * `GET /v1/me/widget` (PLAN.md §3.18) through the generated client (`getMyWidget` → the app's HTTP instance:
 * access token, single-flight refresh on 401, Accept-Language). Plain function — also used by the headless task.
 *
 * Backend: at most 10 groups, most recently active first; `groups: []` when `features.widgets` is off. Groups have no
 * emoji / color / avatar. `questionText` is null while the question is not revealed yet (state is still `NEW`).
 */
import { getMyWidget } from '@/api/generated/endpoints/me/me';
import type { MyWidget, WidgetGroup, WidgetQuestionState } from '@/api/generated/model';

export type { MyWidget as WidgetResponse, WidgetGroup, WidgetQuestionState };

export function fetchWidget(signal?: AbortSignal): Promise<MyWidget> {
  return getMyWidget({ signal });
}
