import { create } from 'zustand';

import type { Me } from '@/api/generated/model';

export type SessionStatus = 'loading' | 'ready' | 'error';

type SessionState = {
  status: SessionStatus;
  /** Kept in memory only; the refresh token lives in SecureStore (see features/session/auth.ts). */
  accessToken: string | null;
  /** Epoch ms when the access token expires. */
  accessTokenExpiresAt: number | null;
  user: Me | null;
  /** Age gate finished (persisted in SecureStore). */
  onboarded: boolean;
  setStatus: (status: SessionStatus) => void;
  setAccessToken: (token: string | null, expiresAt?: number | null) => void;
  setUser: (user: Me | null) => void;
  setOnboarded: (onboarded: boolean) => void;
};

export const useSessionStore = create<SessionState>()((set) => ({
  status: 'loading',
  accessToken: null,
  accessTokenExpiresAt: null,
  user: null,
  onboarded: false,
  setStatus: (status) => set({ status }),
  setAccessToken: (accessToken, accessTokenExpiresAt = null) => set({ accessToken, accessTokenExpiresAt }),
  setUser: (user) => set({ user }),
  setOnboarded: (onboarded) => set({ onboarded }),
}));
