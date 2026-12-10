/**
 * Android home-screen widgets (PLAN.md §3.18): wraps the `react-native-android-widget` config plugin and adds what it
 * can't do — widget picker names / descriptions in the app's languages, taken from src/i18n (`widget.picker.*`).
 *
 * - default strings (English) go into res/values/strings.xml, Bosnian into res/values-<lang>/spillit_widget_strings.xml
 *   (bs + hr + sr, the same aliases the app uses);
 * - the library marks its description strings `translatable="false"`; they are re-set here without that flag, so the
 *   translations above don't trip Android lint in release builds.
 *
 * Widget names must match WIDGET_SMALL / WIDGET_MEDIUM in src/features/widget/store.ts.
 */
const { AndroidConfig, withDangerousMod, withStringsXml } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
const withAndroidWidgets = require('react-native-android-widget/app.plugin.js').default;

const en = require('../src/i18n/en.json');
const bs = require('../src/i18n/bs.json');

const UPDATE_PERIOD_MS = 30 * 60 * 1000; // Android's minimum
const BOSNIAN_RESOURCE_LOCALES = ['bs', 'hr', 'sr'];

const WIDGETS = [
  {
    name: 'SpillitQuestion',
    textKey: 'small',
    minWidth: '110dp',
    minHeight: '110dp',
    targetCellWidth: 2,
    targetCellHeight: 2,
  },
  {
    name: 'SpillitGroups',
    textKey: 'medium',
    minWidth: '250dp',
    minHeight: '110dp',
    targetCellWidth: 4,
    targetCellHeight: 2,
  },
];

/** Same files expo-font loads at runtime (src/theme/typography.ts); the widget draws natively, so it needs them as assets. */
const FONTS = [
  './node_modules/@expo-google-fonts/bricolage-grotesque/700Bold/BricolageGrotesque_700Bold.ttf',
  './node_modules/@expo-google-fonts/bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf',
  './node_modules/@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf',
  './node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
  './node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf',
  './node_modules/@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf',
];

const labelKey = (widget) => `widget_${widget.name.toLowerCase()}_label`;
const descriptionKey = (widget) => `widget_${widget.name.toLowerCase()}_description`;

function texts(translations, widget) {
  const picker = translations.widget.picker;
  return { label: picker[`${widget.textKey}Name`], description: picker[`${widget.textKey}Description`] };
}

/** Android string resource escaping (apostrophes, quotes, leading @ / ?). */
function androidEscape(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/^([@?])/, '\\$1');
}

function xmlEscape(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Default (English) strings. Must be added BEFORE the library plugin: mods added first run last, so this wins. */
function withDefaultStrings(config) {
  return withStringsXml(config, (cfg) => {
    const items = WIDGETS.flatMap((widget) => {
      const t = texts(en, widget);
      return [
        // No androidEscape here: Expo's strings.xml writer escapes apostrophes/quotes itself (double escaping
        // showed "Today\\'s" in the widget picker).
        { $: { name: labelKey(widget) }, _: t.label },
        { $: { name: descriptionKey(widget) }, _: t.description },
      ];
    });
    cfg.modResults = AndroidConfig.Strings.setStringItem(items, cfg.modResults);
    return cfg;
  });
}

function withTranslatedStrings(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const lines = WIDGETS.flatMap((widget) => {
        const t = texts(bs, widget);
        return [
          `    <string name="${labelKey(widget)}">${xmlEscape(androidEscape(t.label))}</string>`,
          `    <string name="${descriptionKey(widget)}">${xmlEscape(androidEscape(t.description))}</string>`,
        ];
      });
      const xml = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${lines.join('\n')}\n</resources>\n`;
      for (const locale of BOSNIAN_RESOURCE_LOCALES) {
        const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res', `values-${locale}`);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'spillit_widget_strings.xml'), xml);
      }
      return cfg;
    },
  ]);
}

module.exports = function withSpillitWidgets(config) {
  config = withDefaultStrings(config);
  config = withTranslatedStrings(config);
  return withAndroidWidgets(config, {
    fonts: FONTS,
    widgets: WIDGETS.map((widget) => ({
      name: widget.name,
      label: `@string/${labelKey(widget)}`,
      // Only makes the library reference @string/widget_<name>_description; the text itself is set above.
      description: texts(en, widget).description,
      minWidth: widget.minWidth,
      minHeight: widget.minHeight,
      targetCellWidth: widget.targetCellWidth,
      targetCellHeight: widget.targetCellHeight,
      resizeMode: 'horizontal|vertical',
      updatePeriodMillis: UPDATE_PERIOD_MS,
    })),
  });
};
