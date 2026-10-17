import HarnessDeskCore
import SwiftUI
import AppKit

@main
struct HarnessDeskMacApp: App {
    @NSApplicationDelegateAdaptor(ApplicationDelegate.self) private var delegate
    var body: some Scene {
        WindowGroup {
            SessionBrowserView()
                .frame(minWidth: 720, minHeight: 500)
        }
    }
}

final class ApplicationDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        HarnessDeskStartup.configureNotifications { NotificationManager.shared.configure() }
        #if DEBUG
        if HarnessDeskStartup.isEphemeralQualification {
            NSLog("HarnessDesk internal ephemeral qualification: host connections and APNs disabled")
        }
        #endif
    }
    func application(_ application: NSApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        HarnessDeskStartup.configureNotifications { NotificationManager.shared.received(token: deviceToken) }
    }
    func application(_ application: NSApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        HarnessDeskStartup.configureNotifications { NotificationManager.shared.registrationFailed(error) }
    }
}
