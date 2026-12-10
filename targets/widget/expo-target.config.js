/**
 * iOS home-screen widget (WidgetKit) — PLAN.md §3.18. Linked into the Xcode project by `@bacons/apple-targets`
 * on `expo prebuild -p ios`; Android builds never touch this folder.
 *
 * Colors mirror src/theme/tokens.ts (light / dark) and are generated into Assets.xcassets at prebuild
 * (`Color("surface")` in Swift). Change tokens.ts → change them here too.
 * The App Group must match WIDGET_APP_GROUP (src/features/widget/store.ts, app.config.ts) and `appGroup` in widgets.swift.
 *
 * NOT built or run yet (no Mac in the project so far) — see CLAUDE.md.
 */
const APP_GROUP = 'group.app.spillit.mobile';

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'SpillitWidget',
  displayName: 'Spillit',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  entitlements: {
    'com.apple.security.application-groups': config.ios?.entitlements?.['com.apple.security.application-groups'] ?? [
      APP_GROUP,
    ],
  },
  colors: {
    $widgetBackground: { light: '#FFFFFF', dark: '#1E1638' },
    $accent: { light: '#6B4BF0', dark: '#7B5CFF' },
    surface: { light: '#FFFFFF', dark: '#1E1638' },
    surfaceAlt: { light: '#EFEBF8', dark: '#2A2050' },
    primarySoft: { light: '#ECE6FF', dark: '#2F2361' },
    text: { light: '#1B1433', dark: '#F5F2FF' },
    textMuted: { light: '#5F5781', dark: '#A99DD3' },
    highlight: { light: '#5636DE', dark: '#C8FF3D' },
    skyText: { light: '#05729A', dark: '#6FE0FF' },
    sunText: { light: '#855900', dark: '#FFD465' },
    onLight: { light: '#120D24', dark: '#120D24' },
    // Group tiles: hue_<Hue> (hueFromKey in src/theme/useTheme.ts).
    hue_primary: { light: '#6B4BF0', dark: '#7B5CFF' },
    hue_pink: { light: '#F03A8F', dark: '#FF4FA3' },
    hue_sky: { light: '#14B3E0', dark: '#3DD6FF' },
    hue_sun: { light: '#F5B400', dark: '#FFC93D' },
    hue_accent: { light: '#9BD400', dark: '#C8FF3D' },
  },
});
