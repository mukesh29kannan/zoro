// Ready-to-enable iOS WidgetKit + ActivityKit (Dynamic Island / Lock Screen Live Activity)
// Template for Xcode builds signed with an Apple Developer account supporting App Groups.
// Unsigned sideloaded IPAs use Lock Screen local Rest Timer alerts instead (zero paid entitlements).

import ActivityKit
import SwiftUI
import WidgetKit

struct FormWorkoutAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var exerciseName: String
        var completedSets: Int
        var totalSets: Int
        var restEndsAt: Date?
    }
    var sessionName: String
}

struct FormWidgetEntry: TimelineEntry {
    let date: Date
    let workout: String
    let programName: String
    let steps: Int
    let stepGoal: Int
}

struct FormProvider: TimelineProvider {
    func placeholder(in context: Context) -> FormWidgetEntry {
        FormWidgetEntry(date: Date(), workout: "Upper body", programName: "Upper / Lower × PPL", steps: 6420, stepGoal: 10000)
    }

    func getSnapshot(in context: Context, completion: @escaping (FormWidgetEntry) -> Void) {
        completion(loadEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FormWidgetEntry>) -> Void) {
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [loadEntry()], policy: .after(nextRefresh)))
    }

    private func loadEntry() -> FormWidgetEntry {
        let defaults = UserDefaults(suiteName: "group.com.formfitness.app")
        return FormWidgetEntry(
            date: Date(),
            workout: defaults?.string(forKey: "workout") ?? "Today's Workout",
            programName: defaults?.string(forKey: "programName") ?? "FORM Fitness",
            steps: defaults?.integer(forKey: "steps") ?? 0,
            stepGoal: max(1, defaults?.integer(forKey: "stepGoal") ?? 10000)
        )
    }
}

struct FormHomeWidgetView: View {
    var entry: FormWidgetEntry
    var progress: Double { min(1.0, Double(entry.steps) / Double(entry.stepGoal)) }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("FORM")
                    .font(.caption2.bold())
                    .tracking(2)
                    .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
                Spacer()
                Text("\(entry.steps.formatted()) steps")
                    .font(.caption2.bold())
                    .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
            }
            Text(entry.workout)
                .font(.title3.bold())
                .foregroundColor(.white)
                .lineLimit(1)
            Text(entry.programName)
                .font(.caption)
                .foregroundColor(.gray)
                .lineLimit(1)
            ProgressView(value: progress)
                .tint(Color(red: 0.78, green: 0.98, blue: 0.40))
        }
        .padding()
        .containerBackground(Color(red: 0.08, green: 0.11, blue: 0.07), for: .widget)
    }
}

@available(iOS 16.2, *)
struct FormLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: FormWorkoutAttributes.self) { context in
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(context.attributes.sessionName.uppercased())
                        .font(.caption2.bold())
                        .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
                    Text(context.state.exerciseName)
                        .font(.headline)
                        .foregroundColor(.white)
                    Text("\(context.state.completedSets)/\(context.state.totalSets) sets")
                        .font(.caption)
                        .foregroundColor(.gray)
                }
                Spacer()
                if let end = context.state.restEndsAt, end > Date() {
                    Text(timerInterval: Date()...end, countsDown: true)
                        .font(.title2.monospacedDigit().bold())
                        .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
                }
            }
            .padding()
            .activityBackgroundTint(Color(red: 0.09, green: 0.11, blue: 0.08))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.attributes.sessionName)
                        .font(.caption.bold())
                        .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text("\(context.state.completedSets)/\(context.state.totalSets)")
                        .font(.caption.monospacedDigit())
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.state.exerciseName)
                        .font(.subheadline.bold())
                }
            } compactLeading: {
                Text("FORM")
                    .font(.caption2.bold())
                    .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
            } compactTrailing: {
                if let end = context.state.restEndsAt, end > Date() {
                    Text(timerInterval: Date()...end, countsDown: true)
                        .font(.caption2.monospacedDigit())
                        .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
                } else {
                    Text("\(context.state.completedSets)/\(context.state.totalSets)")
                        .font(.caption2.monospacedDigit())
                }
            } minimal: {
                Text("F")
                    .font(.caption2.bold())
                    .foregroundColor(Color(red: 0.78, green: 0.98, blue: 0.40))
            }
        }
    }
}

struct FormHomeWidget: Widget {
    let kind = "FormHomeWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: FormProvider()) { entry in
            FormHomeWidgetView(entry: entry)
        }
        .configurationDisplayName("FORM Today")
        .description("View today's workout and live daily step progress.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
