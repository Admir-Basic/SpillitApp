import SwiftUI
import WidgetKit

@main
struct SpillitWidgetBundle: WidgetBundle {
  var body: some Widget {
    SpillitQuestionWidget()
    SpillitGroupsWidget()
  }
}
