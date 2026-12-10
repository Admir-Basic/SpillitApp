/** Invite codes are 10 base62 chars; group IDs (shortId) are 6 uppercase chars typed by hand. */
const SHORT_ID_MAX = 8;

export type JoinInput =
  | { kind: 'invite'; code: string; ref?: string }
  | { kind: 'shortId'; shortId: string }
  | null;

/** Accepts a pasted invite link (…/j/<code>), a raw invite code, or a group ID. */
export function parseJoinInput(raw: string): JoinInput {
  const value = raw.trim();
  if (!value) return null;
  const link = value.match(/\/j\/([A-Za-z0-9_-]+)/);
  // ?r=<referral code> = the member who shared the link (PLAN §7.1).
  const ref = value.match(/[?&]r=([A-Za-z0-9]+)/)?.[1];
  if (link?.[1]) return { kind: 'invite', code: link[1], ...(ref ? { ref } : {}) };
  const compact = value.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9_-]+$/.test(compact)) return null;
  if (compact.length > SHORT_ID_MAX) return { kind: 'invite', code: compact };
  return { kind: 'shortId', shortId: compact.toUpperCase() };
}
