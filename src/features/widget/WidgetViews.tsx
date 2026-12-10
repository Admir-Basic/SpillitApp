'use no memo';
/**
 * Android home-screen widgets (react-native-android-widget, PLAN.md §3.18).
 * These are NOT React Native views: the library walks the JSX by calling the functions directly, so no hooks and
 * no React Compiler here ("use no memo" above). Colors come from the design tokens; text is already translated
 * in the stored document (see payload.ts).
 */
import { type ColorProp, FlexWidget, SvgWidget, TextWidget, type WidgetRepresentation } from 'react-native-android-widget';

import { fontFamily, onColor, palette, radii, type ThemeName } from '@/theme';

import { type StoredWidget, type StoredWidgetGroup, WIDGET_MEDIUM } from './store';

type Colors = (typeof palette)[ThemeName];

const hex = (color: string) => color as ColorProp;

/** lucide "flame" outline — the same icon the app uses for the streak. */
function flameSvg(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`;
}

function groupA11y(group: StoredWidgetGroup): string {
  return [group.name, group.stateLabel, group.questionText, group.streakLabel].filter(Boolean).join('. ');
}

/** Initial on the group's hue — the same tile as on the Home card (hue from the group id, not from the backend). */
function Tile({ c, group, size }: { c: Colors; group: StoredWidgetGroup; size: number }) {
  const fill = c[group.hue];
  return (
    <FlexWidget
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size / 3),
        backgroundColor: hex(fill),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text={group.initial}
        allowFontScaling={false}
        maxLines={1}
        style={{ color: hex(onColor(fill)), fontSize: Math.round(size * 0.48), fontFamily: fontFamily.bodyBold }}
      />
    </FlexWidget>
  );
}

/** Render only when the streak is > 0 — a widget component must never return null (the library calls it directly). */
function Streak({ c, group }: { c: Colors; group: StoredWidgetGroup }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 3 }}>
      <SvgWidget svg={flameSvg(c.sunText)} style={{ width: 14, height: 14 }} />
      <TextWidget
        text={String(group.streak)}
        maxLines={1}
        style={{ color: hex(c.sunText), fontSize: 13, fontFamily: fontFamily.bodyBold }}
      />
    </FlexWidget>
  );
}

/** Empty / logged-out / feature off: a prompt that opens the app. */
function OpenPrompt({ c, data, compact }: { c: Colors; data: StoredWidget; compact: boolean }) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${data.labels.openTitle}. ${data.labels.openBody}`}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: hex(c.surface),
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: hex(c.border),
        padding: 14,
        alignItems: 'center',
        justifyContent: 'center',
        flexGap: 4,
      }}
    >
      <TextWidget
        text={data.labels.appName}
        maxLines={1}
        style={{ color: hex(c.highlight), fontSize: 18, fontFamily: fontFamily.displayExtraBold }}
      />
      <TextWidget
        text={data.labels.openTitle}
        maxLines={1}
        style={{ color: hex(c.text), fontSize: 14, fontFamily: fontFamily.bodySemiBold, textAlign: 'center' }}
      />
      <TextWidget
        text={data.labels.openBody}
        maxLines={compact ? 3 : 2}
        truncate="END"
        style={{ color: hex(c.textMuted), fontSize: 12, fontFamily: fontFamily.body, textAlign: 'center' }}
      />
    </FlexWidget>
  );
}

/** Small "Question of the day": one group — name, question text or the "Answered" state, streak. */
function SmallWidget({ c, data }: { c: Colors; data: StoredWidget }) {
  const group = data.groups[0];
  if (!group) return <OpenPrompt c={c} data={data} compact />;
  const isNew = group.state === 'NEW';
  const answered = group.state === 'ANSWERED';
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: group.url }}
      accessibilityLabel={groupA11y(group)}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: hex(c.surface),
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: hex(isNew ? c.primary : c.border),
        padding: 14,
        flexDirection: 'column',
      }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <Tile c={c} group={group} size={24} />
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={group.name}
            maxLines={1}
            truncate="END"
            style={{ color: hex(c.textMuted), fontSize: 12, fontFamily: fontFamily.bodySemiBold }}
          />
        </FlexWidget>
      </FlexWidget>

      <FlexWidget style={{ width: 'match_parent', flex: 1, justifyContent: 'center', flexGap: 2 }}>
        {isNew ? (
          <TextWidget
            text={group.text}
            maxLines={4}
            truncate="END"
            style={{ color: hex(c.text), fontSize: 15, fontFamily: fontFamily.displayBold }}
          />
        ) : (
          <TextWidget
            text={group.stateLabel}
            maxLines={2}
            truncate="END"
            style={{
              color: hex(answered ? c.skyText : c.textMuted),
              fontSize: answered ? 16 : 13,
              fontFamily: answered ? fontFamily.displayBold : fontFamily.bodyMedium,
            }}
          />
        )}
        {answered && group.questionText ? (
          <TextWidget
            text={group.questionText}
            maxLines={2}
            truncate="END"
            style={{ color: hex(c.textMuted), fontSize: 12, fontFamily: fontFamily.body }}
          />
        ) : null}
      </FlexWidget>

      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {isNew ? (
          <FlexWidget style={{ backgroundColor: hex(c.pink), borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
            <TextWidget
              text={group.stateLabel}
              maxLines={1}
              style={{ color: hex(onColor(c.pink)), fontSize: 11, fontFamily: fontFamily.bodyBold }}
            />
          </FlexWidget>
        ) : (
          <TextWidget
            text={data.labels.title}
            maxLines={1}
            truncate="END"
            style={{ color: hex(c.textMuted), fontSize: 11, fontFamily: fontFamily.bodyMedium }}
          />
        )}
        {group.streak > 0 ? <Streak c={c} group={group} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}

function GroupRow({ c, group, lines }: { c: Colors; group: StoredWidgetGroup; lines: number }) {
  const isNew = group.state === 'NEW';
  const answered = group.state === 'ANSWERED';
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: group.url }}
      accessibilityLabel={groupA11y(group)}
      style={{
        width: 'match_parent',
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 10,
        backgroundColor: hex(isNew ? c.primarySoft : c.surfaceAlt),
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      <Tile c={c} group={group} size={30} />
      <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
        <TextWidget
          text={group.name}
          maxLines={1}
          truncate="END"
          style={{ color: hex(c.text), fontSize: 13, fontFamily: fontFamily.bodySemiBold }}
        />
        <TextWidget
          text={isNew ? group.text : group.stateLabel}
          maxLines={isNew ? lines : 1}
          truncate="END"
          style={{
            color: hex(answered ? c.skyText : isNew ? c.text : c.textMuted),
            fontSize: 12,
            fontFamily: answered ? fontFamily.bodySemiBold : fontFamily.body,
          }}
        />
      </FlexWidget>
      {isNew ? <FlexWidget style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: hex(c.pink) }} /> : null}
      {group.streak > 0 ? <Streak c={c} group={group} /> : null}
    </FlexWidget>
  );
}

/** Medium: up to 3 groups, one tappable row each. */
function MediumWidget({ c, data }: { c: Colors; data: StoredWidget }) {
  if (data.groups.length === 0) return <OpenPrompt c={c} data={data} compact={false} />;
  const lines = data.groups.length >= 3 ? 1 : 2;
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: hex(c.surface),
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: hex(c.border),
        padding: 10,
        flexDirection: 'column',
        flexGap: 6,
      }}
    >
      {data.groups.map((group) => (
        <GroupRow key={group.id} c={c} group={group} lines={lines} />
      ))}
    </FlexWidget>
  );
}

function tree(widgetName: string, data: StoredWidget, theme: ThemeName) {
  const c = palette[theme];
  return widgetName === WIDGET_MEDIUM ? <MediumWidget c={c} data={data} /> : <SmallWidget c={c} data={data} />;
}

/**
 * What to draw for one widget. Follows the in-app theme choice: "System" → light + dark variants (the launcher
 * switches with the device), otherwise the chosen theme in both.
 */
export function renderSpillitWidget(widgetName: string, data: StoredWidget): WidgetRepresentation {
  // The feature flag went off after the last fetch → never show stale groups.
  const shown = data.enabled ? data : { ...data, groups: [] };
  if (shown.theme === 'system') {
    return { light: tree(widgetName, shown, 'light'), dark: tree(widgetName, shown, 'dark') };
  }
  return tree(widgetName, shown, shown.theme);
}
