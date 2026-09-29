import Foundation
import Observation
import UserNotifications
#if os(macOS)
import AppKit
#else
import UIKit
#endif

public struct NotificationRoute: Equatable {
    public let hostID: String
    public let harnessID: String
    public let sessionID: String
}

@MainActor
@Observable
public final class NotificationManager: NSObject, UNUserNotificationCenterDelegate {
    public static let shared = NotificationManager()
    public private(set) var status = ""
    public var route: NotificationRoute?
    private var token: String?
    private var pending: [String: JSONRPCClient] = [:]
    private var active: [String: JSONRPCClient] = [:]
    private var registering = false
    private let consentKey = "HarnessDesk.notificationHosts"

    public func configure() {
        UNUserNotificationCenter.current().delegate = self
        if !(UserDefaults.standard.stringArray(forKey: consentKey) ?? []).isEmpty { registerWithApple() }
    }

    public func enable(host: String, channel: JSONRPCClient, explicit: Bool = true) async {
        do {
            let center = UNUserNotificationCenter.current()
            let settings = await center.notificationSettings()
            if settings.authorizationStatus != .authorized && settings.authorizationStatus != .provisional {
                guard explicit, try await center.requestAuthorization(options: [.alert, .sound, .badge]) else {
                    status = "Notifications are not authorized in system settings."
                    return
                }
            }
            var hosts = Set(UserDefaults.standard.stringArray(forKey: consentKey) ?? [])
            hosts.insert(host)
            UserDefaults.standard.set(Array(hosts), forKey: consentKey)
            active[host] = channel
            pending[host] = channel
            if let token { await register(token: token) }
            else { status = "Waiting for an APNs device token"; registerWithApple() }
        } catch { status = error.localizedDescription }
    }

    public func restore(host: String, channel: JSONRPCClient) async {
        if (UserDefaults.standard.stringArray(forKey: consentKey) ?? []).contains(host) {
            await enable(host: host, channel: channel, explicit: false)
        }
    }

    public func revoke(host: String, channel: JSONRPCClient) async {
        do {
            _ = try await channel.call("notifications/revoke")
            let hosts = (UserDefaults.standard.stringArray(forKey: consentKey) ?? []).filter { $0 != host }
            UserDefaults.standard.set(hosts, forKey: consentKey)
            pending.removeValue(forKey: host)
            active.removeValue(forKey: host)
            status = "Device notification registration revoked"
        } catch { status = error.localizedDescription }
    }

    public func received(token: Data) {
        let value = token.map { String(format: "%02x", $0) }.joined()
        self.token = value
        pending = active
        Task { await register(token: value) }
    }

    public func registrationFailed(_ error: Error) { status = "APNs registration failed: \(error.localizedDescription)" }

    private func register(token: String) async {
        guard !registering else { return }
        registering = true
        defer { registering = false }
        guard let topic = Bundle.main.bundleIdentifier,
              let environment = Bundle.main.object(forInfoDictionaryKey: "HarnessDeskPushEnvironment") as? String,
              ["sandbox", "production"].contains(environment) else {
            status = "This build has no APNs environment configuration."
            return
        }
        var latest = token
        repeat {
        latest = self.token ?? latest
        let sending = latest
        for (host, channel) in pending {
            do {
                _ = try await channel.call("notifications/register", params: .object([
                    "token": .string(sending), "topic": .string(topic), "environment": .string(environment)
                ]))
                if self.token == sending { pending.removeValue(forKey: host) }
                status = "Device registered with the host for notifications"
            } catch { status = error.localizedDescription }
        }
        } while self.token != latest && !pending.isEmpty
    }

    private func registerWithApple() {
        #if os(macOS)
        NSApplication.shared.registerForRemoteNotifications()
        #else
        UIApplication.shared.registerForRemoteNotifications()
        #endif
    }

    public nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        let data = response.notification.request.content.userInfo
        guard let host = data["hostId"] as? String, let harness = data["harnessId"] as? String,
              let session = data["sessionId"] as? String else { return }
        await MainActor.run { self.route = NotificationRoute(hostID: host, harnessID: harness, sessionID: session) }
    }
}
