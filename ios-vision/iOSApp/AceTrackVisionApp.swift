import SwiftUI
import AceTrackVisionCore

@main
struct AceTrackVisionApp: App {
    var body: some Scene {
        WindowGroup {
            LiveTrackingView()
                .preferredColorScheme(.dark)
        }
    }
}
