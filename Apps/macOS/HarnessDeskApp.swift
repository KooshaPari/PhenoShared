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
    func applicationDidFinishLaunching(_ notification: Notification) { NotificationManager.shared.configure() }
    func application(_ application: NSApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) { NotificationManager.shared.received(token: deviceToken) }
    func application(_ application: NSApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) { NotificationManager.shared.registrationFailed(error) }
}
