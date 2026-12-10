/**
 * Spillit logo — single source of truth for every logo asset (app icon, adaptive/monochrome icon,
 * splash, web/dashboard favicon). The in-app <LogoMark> (src/components/Logo.tsx) draws the same paths.
 *
 * Mark: a lime speech bubble with side-glancing eyes ("did you hear…?") whose tail drips a pink drop
 * ("spill the tea"). Colors = palette.dark (src/theme/tokens.ts).
 */
export const COLORS = {
  violet: '#7B5CFF', // primary
  violetDeep: '#5B3BE6', // primaryDeep
  night: '#120D24', // bg / onLight
  lime: '#C8FF3D', // accent
  pink: '#FF4FA3',
  white: '#FFFFFF',
};

/** Paths in a 1024×1024 box. Visual centre of the mark: CENTER (used when scaling). */
export const CENTER = { x: 520, y: 578 };

export const MARK = {
  bubble: 'M552 179a283 283 0 1 1-168 511c-25 52-66 96-118 122 22-48 50-110 64-172A283 283 0 0 1 552 179Z',
  drop: 'M252 834c26 38 46 66 46 96a46 46 0 0 1-92 0c0-30 20-58 46-96Z',
  eyes: [
    { cx: 500, cy: 452, rx: 42, ry: 62 },
    { cx: 642, cy: 452, rx: 42, ry: 62 },
  ],
  sparkles: [
    { cx: 516, cy: 424, r: 14 },
    { cx: 658, cy: 424, r: 14 },
  ],
};

/**
 * The mark as SVG elements. `mono` = single-colour silhouette (eyes cut out) for Android themed icons.
 */
export function markElements({ mono = false, color = mono ? COLORS.white : undefined } = {}) {
  const eyes = MARK.eyes.map((e) => `<ellipse cx="${e.cx}" cy="${e.cy}" rx="${e.rx}" ry="${e.ry}"/>`).join('');
  if (mono) {
    return `<defs><mask id="m"><rect width="1024" height="1024" fill="#fff"/><g fill="#000">${eyes}</g></mask></defs>
<g mask="url(#m)" fill="${color}"><path d="${MARK.bubble}"/><path d="${MARK.drop}"/></g>`;
  }
  const sparkles = MARK.sparkles.map((s) => `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}"/>`).join('');
  return `<path d="${MARK.bubble}" fill="${COLORS.lime}"/>
<path d="${MARK.drop}" fill="${COLORS.pink}"/>
<g fill="${COLORS.night}">${eyes}</g>
<g fill="${COLORS.white}">${sparkles}</g>`;
}

const gradient = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${COLORS.violet}"/><stop offset="1" stop-color="${COLORS.violetDeep}"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.42" r="0.55"><stop offset="0" stop-color="#ffffff" stop-opacity="0.18"/>
<stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`;

const scaled = (inner, scale) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-${CENTER.x} -${CENTER.y})">${inner}</g>`;

const svg = (body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;

/** All variants as SVG strings. */
export const VARIANTS = {
  /** iOS / legacy icon: full-bleed violet gradient (the OS applies its own mask). */
  icon: svg(`<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>${scaled(markElements(), 0.8)}`, gradient),
  /** Android adaptive icon layers: content must fit the 66% safe zone. */
  adaptiveForeground: svg(scaled(markElements(), 0.64)),
  adaptiveBackground: svg(`<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#glow)"/>`, gradient),
  adaptiveMonochrome: svg(scaled(markElements({ mono: true }), 0.64)),
  /** Splash: the mark alone on the night background (set in app.config.ts). */
  splash: svg(scaled(markElements(), 0.94)),
  /** Web / dashboard favicon: rounded tile. */
  favicon: svg(`<rect width="1024" height="1024" rx="232" fill="url(#bg)"/>${scaled(markElements(), 0.84)}`, gradient),
};
