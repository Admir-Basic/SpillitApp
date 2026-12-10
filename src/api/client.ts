/**
 * Custom fetch mutator used by the orval-generated client (src/api/generated/).
 * Base URL: EXPO_PUBLIC_API_URL (see src/config/env.ts). Generated paths already include `/v1`.
 *
 * Auth: the access token comes from the session store. On a 401 the request waits for ONE
 * shared (single-flight) refresh registered by features/session/auth.ts and is retried once.
 */
import { env } from '@/config/env';
import i18n from '@/i18n';
import { useSessionStore } from '@/stores/session';

export class ApiError<TBody = unknown> extends Error {
  readonly status: number;
  readonly body: TBody;

  constructor(status: number, body: TBody, url: string) {
    super(`API ${status} on ${url}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/** Picked up by orval for the generated hooks' error type. */
export type ErrorType<TError> = ApiError<TError>;
/** Picked up by orval for request body types. */
export type BodyType<TBody> = TBody;

type AuthHandlers = {
  /** Single-flight session refresh. Resolves true when a new access token is available. */
  refresh: () => Promise<boolean>;
};

let authHandlers: AuthHandlers | null = null;

/** Registered once by the session module (avoids an import cycle client ↔ session). */
export function configureAuth(handlers: AuthHandlers): void {
  authHandlers = handlers;
}

/** Refresh a little before the access token actually expires. */
const EXPIRY_MARGIN_MS = 30_000;

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) return response.json();
  const text = await response.text();
  return text.length > 0 ? text : undefined;
}

function isAuthEndpoint(url: string): boolean {
  return url.startsWith('/v1/auth/');
}

async function send(url: string, options: RequestInit, token: string | null): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  headers.set('Accept-Language', i18n.language);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${env.apiUrl}${url}`, { ...options, headers });
}

export const apiFetch = async <T>(url: string, options: RequestInit = {}): Promise<T> => {
  const authed = !isAuthEndpoint(url) && authHandlers !== null;

  if (authed) {
    const { accessToken, accessTokenExpiresAt } = useSessionStore.getState();
    const expiringSoon = accessTokenExpiresAt !== null && accessTokenExpiresAt - Date.now() < EXPIRY_MARGIN_MS;
    if (accessToken && expiringSoon) await authHandlers?.refresh().catch(() => false);
  }

  const usedToken = useSessionStore.getState().accessToken;
  let response = await send(url, options, isAuthEndpoint(url) ? null : usedToken);

  if (response.status === 401 && authed) {
    // Another request may already have refreshed while this one was in flight.
    const current = useSessionStore.getState().accessToken;
    const refreshed = current !== usedToken || (await authHandlers?.refresh().catch(() => false));
    if (refreshed) response = await send(url, options, useSessionStore.getState().accessToken);
  }

  const body = await parseBody(response);
  if (!response.ok) throw new ApiError(response.status, body, url);
  return body as T;
};

export default apiFetch;
