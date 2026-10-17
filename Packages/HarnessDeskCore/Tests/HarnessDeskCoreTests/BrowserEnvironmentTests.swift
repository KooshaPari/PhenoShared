import Foundation
import Testing
@testable import HarnessDeskCore

@MainActor
@Suite struct BrowserEnvironmentTests {
    final class PersistenceSpy: BrowserPreferences, BrowserPairing {
        var values = ["HarnessDesk.lastHost": "ws://127.0.0.1:9"]
        var tokens = ["ws://127.0.0.1:9": "saved-test-token"]
        var reads: [String] = []
        var writes: [String] = []
        func string(forKey key: String) -> String? { reads.append(key); return values[key] }
        func set(_ value: String, forKey key: String) { writes.append(key); values[key] = value }
        func removeObject(forKey key: String) { writes.append(key); values.removeValue(forKey: key) }
        func token(for host: String) throws -> String? { reads.append("token:" + host); return tokens[host] }
        func save(token: String, for host: String) throws { writes.append("token:" + host); tokens[host] = token }
        func forget(host: String) throws { writes.append("forget:" + host); tokens.removeValue(forKey: host) }
    }
    enum ProbeStop: Error { case beforeNetwork }

    @Test func ephemeralStartupDoesNotConstructLiveServicesOrReachNetwork() async {
        let live = PersistenceSpy()
        var liveFactories = 0
        var clients = 0
        var environment = BrowserEnvironment.startup(qualification: true) {
            liveFactories += 1
            return BrowserEnvironment(preferences: live, pairing: live, permitsConnections: true)
        }
        environment.makeClient = { _, _ in clients += 1; throw ProbeStop.beforeNetwork }
        let model = SessionBrowserModel(environment: environment)
        #expect(model.hostAddress.isEmpty)
        #expect(model.pairingToken.isEmpty)
        let id = model.deviceId
        #expect(id == model.deviceId)
        #expect(UUID(uuidString: id) != nil)
        model.hostAddress = "ws://127.0.0.1:9"
        model.pairingToken = "test-only"
        await model.connect()
        #expect(!model.isConnected)
        #expect(model.errorMessage?.contains("qualification") == true)
        await model.open(NotificationRoute(hostID: "existing", harnessID: "h", sessionID: "s"))
        await model.enableNotifications()
        await model.disableNotifications()
        model.forgetHost()
        #expect(model.hostAddress.isEmpty)
        #expect(liveFactories == 0)
        #expect(clients == 0)
        #expect(live.reads.isEmpty)
        #expect(live.writes.isEmpty)
    }

    @Test func ordinaryStartupLoadsPairingPersistsDeviceAndReachesClientFactory() async {
        let persistence = PersistenceSpy()
        var liveFactories = 0
        var clients = 0
        var environment = BrowserEnvironment.startup(qualification: false) {
            liveFactories += 1
            return BrowserEnvironment(preferences: persistence, pairing: persistence, permitsConnections: true)
        }
        environment.makeClient = { _, token in
            clients += 1
            #expect(token == "saved-test-token")
            throw ProbeStop.beforeNetwork
        }
        let model = SessionBrowserModel(environment: environment)
        #expect(model.hostAddress == "ws://127.0.0.1:9")
        #expect(model.pairingToken == "saved-test-token")
        let id = model.deviceId
        #expect(persistence.values["HarnessDesk.deviceId"] == id)
        await model.connect()
        #expect(clients == 1)
        #expect(liveFactories == 1)
        #expect(persistence.reads.contains("token:ws://127.0.0.1:9"))
        model.forgetHost()
        #expect(persistence.values["HarnessDesk.lastHost"] == nil)
        #expect(persistence.tokens.isEmpty)
    }

    @Test func qualificationSuppressesNotificationConfigurationWithPositiveControl() {
        var configurationCalls = 0
        HarnessDeskStartup.configureNotifications(qualification: true) { configurationCalls += 1 }
        #expect(configurationCalls == 0)
        HarnessDeskStartup.configureNotifications(qualification: false) { configurationCalls += 1 }
        #expect(configurationCalls == 1)
    }
}
