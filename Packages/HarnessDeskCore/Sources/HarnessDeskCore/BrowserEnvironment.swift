import Foundation

@MainActor
protocol BrowserPreferences: AnyObject {
    func string(forKey key: String) -> String?
    func set(_ value: String, forKey key: String)
    func removeObject(forKey key: String)
}

@MainActor
protocol BrowserPairing {
    func token(for host: String) throws -> String?
    func save(token: String, for host: String) throws
    func forget(host: String) throws
}

@MainActor
private final class StandardBrowserPreferences: BrowserPreferences {
    func string(forKey key: String) -> String? { UserDefaults.standard.string(forKey: key) }
    func set(_ value: String, forKey key: String) { UserDefaults.standard.set(value, forKey: key) }
    func removeObject(forKey key: String) { UserDefaults.standard.removeObject(forKey: key) }
}

@MainActor
private struct KeychainBrowserPairing: BrowserPairing {
    func token(for host: String) throws -> String? { try PairingStore.token(for: host) }
    func save(token: String, for host: String) throws { try PairingStore.save(token: token, for: host) }
    func forget(host: String) throws { try PairingStore.forget(host: host) }
}

@MainActor
private final class VolatileBrowserState: BrowserPreferences, BrowserPairing {
    private var preferences: [String: String] = [:]
    private var tokens: [String: String] = [:]
    func string(forKey key: String) -> String? { preferences[key] }
    func set(_ value: String, forKey key: String) { preferences[key] = value }
    func removeObject(forKey key: String) { preferences.removeValue(forKey: key) }
    func token(for host: String) throws -> String? { tokens[host] }
    func save(token: String, for host: String) throws { tokens[host] = token }
    func forget(host: String) throws { tokens.removeValue(forKey: host) }
}

/// Selected once, before the app constructs its model or configures notifications.
/// Release builds never interpret the internal qualification argument.
public enum HarnessDeskStartup {
    public static let isEphemeralQualification: Bool = {
        #if DEBUG && os(macOS)
        return ProcessInfo.processInfo.arguments.contains("--qualification-ephemeral")
        #else
        return false
        #endif
    }()

    @MainActor
    public static func configureNotifications(_ configure: () -> Void) {
        configureNotifications(qualification: isEphemeralQualification, configure)
    }

    @MainActor
    static func configureNotifications(qualification: Bool, _ configure: () -> Void) {
        guard !qualification else { return }
        configure()
    }
}

@MainActor
struct BrowserEnvironment {
    let preferences: any BrowserPreferences
    let pairing: any BrowserPairing
    let permitsConnections: Bool
    var makeClient: (URL, String) throws -> JSONRPCClient = { JSONRPCClient(url: $0, bearerToken: $1) }

    static func live() -> BrowserEnvironment {
        BrowserEnvironment(preferences: StandardBrowserPreferences(),
                           pairing: KeychainBrowserPairing(), permitsConnections: true)
    }

    static func startup(qualification: Bool,
                        live: @MainActor () -> BrowserEnvironment = { .live() }) -> BrowserEnvironment {
        #if DEBUG
        if qualification {
            let state = VolatileBrowserState()
            return BrowserEnvironment(preferences: state, pairing: state, permitsConnections: false)
        }
        #endif
        return live()
    }
}
