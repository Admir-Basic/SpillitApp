/**
 * Tiny semver helpers for the force-update check (PLAN.md §15 Faza 6). Pure — no RN imports, so they stay testable.
 * Only `MAJOR.MINOR.PATCH` numbers matter: a missing part counts as 0 ("1.2" = "1.2.0"), a pre-release / build
 * suffix ("1.2.0-beta.1", "1.2.0+42") and a leading "v" are ignored.
 */

/** `[major, minor, patch]`, or null when the string has no leading number at all. */
export function parseVersion(version: string | null | undefined): [number, number, number] | null {
  if (!version) return null;
  const core = version.trim().replace(/^v/i, '').split(/[-+\s]/)[0] ?? '';
  const parts = core.split('.');
  if (parts.length === 0 || !/^\d+$/.test(parts[0] ?? '')) return null;
  const nums = [0, 1, 2].map((i) => {
    const n = Number.parseInt(parts[i] ?? '0', 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
  return nums as [number, number, number];
}

/** -1 if a < b, 0 if equal, 1 if a > b. Unparsable versions compare as equal (never block on garbage). */
export function compareVersions(a: string | null | undefined, b: string | null | undefined): -1 | 0 | 1 {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** True only when both versions are known and `installed` is strictly lower than `minimum`. */
export function isUpdateRequired(installed: string | null | undefined, minimum: string | null | undefined): boolean {
  return compareVersions(installed, minimum) < 0;
}
