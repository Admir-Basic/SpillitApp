/**
 * Readable foregrounds on colored fills (WCAG 2.x relative luminance / contrast ratio).
 * Rule (CLAUDE.md, PLAN.md §12.2): text and icons on a filled color are never picked by hand —
 * use `onColor(fill)` (or `onGradient(stops)`), which returns `onDark` (white) or `onLight` (ink).
 */
import { palette } from './tokens';

const WHITE = palette.dark.onDark;
const INK = palette.dark.onLight;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Parses #RGB / #RRGGBB / #RRGGBBAA (alpha ignored). Unknown formats count as mid grey. */
function rgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((ch) => ch + ch).join('');
  if (!/^[0-9a-fA-F]{6}/.test(h)) return [128, 128, 128];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = rgb(hex).map(channel) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or ink — whichever has the higher contrast with `bg` (ties go to white). */
export function onColor(bg: string): string {
  return contrastRatio(WHITE, bg) >= contrastRatio(INK, bg) ? WHITE : INK;
}

/** Foreground for a gradient: maximises the worst-case contrast over all stops. */
export function onGradient(stops: readonly string[]): string {
  const worst = (fg: string) => Math.min(...stops.map((s) => contrastRatio(fg, s)));
  return worst(WHITE) >= worst(INK) ? WHITE : INK;
}

/** `#RRGGBB` + opacity → `#RRGGBBAA` (for glows, scrims and translucent overlays). */
export function alpha(hex: string, opacity: number): string {
  const [r, g, b] = rgb(hex);
  const a = Math.round(Math.min(1, Math.max(0, opacity)) * 255);
  return `#${[r, g, b, a].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** CSS-style linear gradient for the RN `backgroundImage` style (new architecture). */
export function linearGradient(stops: readonly string[], angleDeg = 135): string {
  return `linear-gradient(${angleDeg}deg, ${stops.join(', ')})`;
}
