import HarnessDeskCore
import SwiftUI

@main
struct HarnessDeskMacApp: App {
    var body: some Scene {
        WindowGroup {
            SessionBrowserView()
                .frame(minWidth: 720, minHeight: 500)
        }
    }
}
