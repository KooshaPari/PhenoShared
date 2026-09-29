import HarnessDeskCore
import SwiftUI
import UIKit

@main
struct HarnessDeskIOSApp: App {
    @UIApplicationDelegateAdaptor(ApplicationDelegate.self) private var delegate
    var body: some Scene {
        WindowGroup {
            SessionBrowserView()
        }
    }
}

final class ApplicationDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool { NotificationManager.shared.configure(); return true }
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) { NotificationManager.shared.received(token: deviceToken) }
    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) { NotificationManager.shared.registrationFailed(error) }
}
