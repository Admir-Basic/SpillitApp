// Spillit home-screen widgets (PLAN.md §3.18) — small "Question of the day" + medium "My groups".
//
// Data: the JSON string the app writes into the App Group's UserDefaults (src/features/widget/store.ts →
// `StoredWidget`). Every label is already translated by the app. The widget never talks to the network: the app
// reloads the timelines after each sync, and the timeline re-reads the store every 30 minutes.
// Tap: `spillit://group/<id>` (expo-router opens the group); without data the app simply opens.

import SwiftUI
import WidgetKit

private let appGroup = "group.app.spillit.mobile"
private let storageKey = "spillit.widget"

// MARK: - Stored payload (subset of StoredWidget; unknown keys are ignored)

struct SpillitGroup: Decodable, Identifiable {
  let id: String
  let name: String
  let initial: String
  let hue: String
  let state: String
  let stateLabel: String
  let text: String
  let streak: Int
  let streakLabel: String
  let url: String
}

struct SpillitLabels: Decodable {
  let appName: String
  let title: String
  let openTitle: String
  let openBody: String
}

struct SpillitPayload: Decodable {
  let enabled: Bool
  let theme: String
  let labels: SpillitLabels
  let groups: [SpillitGroup]

  /// Shown before the app has ever synced (the app's language is unknown here).
  static let empty = SpillitPayload(
    enabled: false,
    theme: "dark",
    labels: SpillitLabels(
      appName: "Spillit",
      title: "Question of the day",
      openTitle: "Open Spillit",
      openBody: "Your question of the day will show up here."
    ),
    groups: []
  )

  static func load() -> SpillitPayload {
    guard
      let json = UserDefaults(suiteName: appGroup)?.string(forKey: storageKey),
      let data = json.data(using: .utf8),
      let payload = try? JSONDecoder().decode(SpillitPayload.self, from: data)
    else { return .empty }
    return payload
  }

  /// Feature switched off after the last sync → never show stale groups.
  var visibleGroups: [SpillitGroup] { enabled ? groups : [] }

  /// The in-app theme choice wins; "system" follows the device.
  var colorScheme: ColorScheme? {
    switch theme {
    case "light": return .light
    case "dark": return .dark
    default: return nil
    }
  }
}

// MARK: - Timeline

struct SpillitEntry: TimelineEntry {
  let date: Date
  let payload: SpillitPayload
}

struct SpillitProvider: TimelineProvider {
  func placeholder(in context: Context) -> SpillitEntry {
    SpillitEntry(date: Date(), payload: .empty)
  }

  func getSnapshot(in context: Context, completion: @escaping (SpillitEntry) -> Void) {
    completion(SpillitEntry(date: Date(), payload: .load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<SpillitEntry>) -> Void) {
    let now = Date()
    let next = Calendar.current.date(byAdding: .minute, value: 30, to: now) ?? now.addingTimeInterval(1800)
    completion(Timeline(entries: [SpillitEntry(date: now, payload: .load())], policy: .after(next)))
  }
}

// MARK: - Pieces

private struct ThemedContainer<Content: View>: View {
  let payload: SpillitPayload
  @Environment(\.colorScheme) private var systemScheme
  @ViewBuilder let content: () -> Content

  var body: some View {
    let scheme = payload.colorScheme ?? systemScheme
    content()
      .environment(\.colorScheme, scheme)
      .containerBackground(for: .widget) {
        Color("surface").environment(\.colorScheme, scheme)
      }
  }
}

private struct GroupTile: View {
  let group: SpillitGroup
  let size: CGFloat

  var body: some View {
    RoundedRectangle(cornerRadius: size / 3, style: .continuous)
      .fill(Color("hue_\(group.hue)"))
      .frame(width: size, height: size)
      .overlay(
        Text(group.initial)
          .font(.system(size: size * 0.48, weight: .bold, design: .rounded))
          // Same rule as onColor() in the app: white only on violet, ink on the bright hues.
          .foregroundStyle(group.hue == "primary" ? Color.white : Color("onLight"))
      )
      .accessibilityHidden(true)
  }
}

private struct StreakBadge: View {
  let group: SpillitGroup

  var body: some View {
    if group.streak > 0 {
      HStack(spacing: 2) {
        Image(systemName: "flame")
        Text("\(group.streak)")
      }
      .font(.system(size: 13, weight: .bold, design: .rounded))
      .foregroundStyle(Color("sunText"))
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(group.streakLabel)
    }
  }
}

private struct OpenPrompt: View {
  let labels: SpillitLabels

  var body: some View {
    VStack(spacing: 4) {
      Text(labels.appName)
        .font(.system(size: 18, weight: .heavy, design: .rounded))
        .foregroundStyle(Color("highlight"))
      Text(labels.openTitle)
        .font(.system(size: 14, weight: .semibold))
        .foregroundStyle(Color("text"))
      Text(labels.openBody)
        .font(.system(size: 12))
        .foregroundStyle(Color("textMuted"))
        .multilineTextAlignment(.center)
        .lineLimit(3)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

// MARK: - Small: question of the day (one group)

private struct QuestionView: View {
  let payload: SpillitPayload

  var body: some View {
    ThemedContainer(payload: payload) {
      if let group = payload.visibleGroups.first {
        VStack(alignment: .leading, spacing: 6) {
          HStack(spacing: 8) {
            GroupTile(group: group, size: 24)
            Text(group.name)
              .font(.system(size: 12, weight: .semibold))
              .foregroundStyle(Color("textMuted"))
              .lineLimit(1)
          }
          Spacer(minLength: 0)
          if group.state == "NEW" {
            Text(group.text)
              .font(.system(size: 15, weight: .bold, design: .rounded))
              .foregroundStyle(Color("text"))
              .lineLimit(4)
          } else {
            Text(group.stateLabel)
              .font(.system(size: group.state == "ANSWERED" ? 16 : 13, weight: .bold, design: .rounded))
              .foregroundStyle(Color(group.state == "ANSWERED" ? "skyText" : "textMuted"))
              .lineLimit(2)
          }
          Spacer(minLength: 0)
          HStack {
            Text(group.state == "NEW" ? group.stateLabel : payload.labels.title)
              .font(.system(size: 11, weight: .semibold))
              .foregroundStyle(Color(group.state == "NEW" ? "highlight" : "textMuted"))
              .lineLimit(1)
            Spacer(minLength: 4)
            StreakBadge(group: group)
          }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetURL(URL(string: group.url))
      } else {
        OpenPrompt(labels: payload.labels)
      }
    }
  }
}

struct SpillitQuestionWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SpillitQuestion", provider: SpillitProvider()) { entry in
      QuestionView(payload: entry.payload)
    }
    .configurationDisplayName("Question of the day")
    .description("Today's question from one of your groups, and your streak.")
    .supportedFamilies([.systemSmall])
  }
}

// MARK: - Medium: up to 3 groups

private struct GroupRow: View {
  let group: SpillitGroup

  var body: some View {
    HStack(spacing: 10) {
      GroupTile(group: group, size: 30)
      VStack(alignment: .leading, spacing: 1) {
        Text(group.name)
          .font(.system(size: 13, weight: .semibold))
          .foregroundStyle(Color("text"))
          .lineLimit(1)
        Text(group.state == "NEW" ? group.text : group.stateLabel)
          .font(.system(size: 12, weight: group.state == "ANSWERED" ? .semibold : .regular))
          .foregroundStyle(Color(group.state == "ANSWERED" ? "skyText" : group.state == "NEW" ? "text" : "textMuted"))
          .lineLimit(1)
      }
      Spacer(minLength: 4)
      if group.state == "NEW" {
        Circle().fill(Color("hue_pink")).frame(width: 8, height: 8).accessibilityHidden(true)
      }
      StreakBadge(group: group)
    }
    .padding(.horizontal, 10)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(
      RoundedRectangle(cornerRadius: 14, style: .continuous)
        .fill(Color(group.state == "NEW" ? "primarySoft" : "surfaceAlt"))
    )
  }
}

private struct GroupsView: View {
  let payload: SpillitPayload

  var body: some View {
    ThemedContainer(payload: payload) {
      let groups = Array(payload.visibleGroups.prefix(3))
      if groups.isEmpty {
        OpenPrompt(labels: payload.labels)
      } else {
        VStack(spacing: 6) {
          ForEach(groups) { group in
            if let url = URL(string: group.url) {
              Link(destination: url) { GroupRow(group: group) }
            } else {
              GroupRow(group: group)
            }
          }
        }
      }
    }
  }
}

struct SpillitGroupsWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "SpillitGroups", provider: SpillitProvider()) { entry in
      GroupsView(payload: entry.payload)
    }
    .configurationDisplayName("My groups")
    .description("Up to three groups with today's question.")
    .supportedFamilies([.systemMedium])
  }
}
