import Foundation
import Observation

public struct HarnessSession: Identifiable, Hashable, Sendable {
    public let harnessId: String
    public let harnessName: String
    public let sessionId: String
    public let cwd: String
    public let title: String?
    public let updatedAt: String?

    public var id: String { "\(harnessId):\(sessionId)" }
}

public struct HarnessAdapter: Identifiable, Sendable {
    public let id: String
    public let name: String
    public let version: String
    public var sessionListSupported: Bool
    public var sessions: [HarnessSession]
    public var issue: String?
    public var discoveryFailed = false
}

@MainActor
@Observable
public final class SessionBrowserModel {
    public var hostAddress = ""
    public var pairingToken = ""
    public private(set) var hostName: String?
    public private(set) var hostID = ""
    public private(set) var notificationsSupported = false
    public var selectedSession: HarnessSession?
    public private(set) var adapters: [HarnessAdapter] = []
    public private(set) var workspaces: [String] = []
    public private(set) var terminals: [RemoteTerminal] = []
    public private(set) var isConnecting = false
    public private(set) var isConnected = false
    public private(set) var errorMessage: String?

    private let environment: BrowserEnvironment

    private var adapterDefinitions: [JSONValue] = []
    private var control: JSONRPCClient?
    private var connectedURL: URL?
    private var connectedToken = ""
    private var fileCapabilities = Set<String>()
    var agentCapabilities: [String: JSONValue] = [:]
    var connectionIDs: [String: String] = [:]
    var agentChannels: [String: JSONRPCClient] = [:]

    public convenience init() {
        self.init(environment: .startup(qualification: HarnessDeskStartup.isEphemeralQualification))
    }

    init(environment: BrowserEnvironment) {
        self.environment = environment
        hostAddress = environment.preferences.string(forKey: "HarnessDesk.lastHost") ?? ""
        if !hostAddress.isEmpty {
            do { pairingToken = try environment.pairing.token(for: hostAddress) ?? "" }
            catch { errorMessage = error.localizedDescription }
        }
    }

    public func forgetHost() {
        disconnect()
        do {
            try environment.pairing.forget(host: hostAddress)
            environment.preferences.removeObject(forKey: "HarnessDesk.lastHost")
            pairingToken = ""
            hostAddress = ""
        } catch { errorMessage = error.localizedDescription }
    }

    public func connect() async {
        guard environment.permitsConnections else {
            errorMessage = "Internal qualification mode disables host connections."
            return
        }
        guard !isConnecting else { return }
        if isConnected, let url = try? makeControlURL(hostAddress),
           url == connectedURL, pairingToken == connectedToken {
            await refreshSessions()
            return
        }
        isConnecting = true
        isConnected = false
        errorMessage = nil
        adapters = []
        await closeConnections()

        do {
            let controlURL = try makeControlURL(hostAddress)
            let client = try environment.makeClient(controlURL, pairingToken)
            try await client.connect()
            control = client
            connectedURL = controlURL
            connectedToken = pairingToken
            let hello = try await client.call("bridge/initialize", params: .object([
                "protocolVersions": .array([.string("1")]),
                "client": .object(["name": .string("HarnessDesk"), "version": .string(HarnessDeskBuild.version)]),
                "deviceId": .string(deviceId),
                "capabilities": .object(["eventReplay": .bool(false), "notifications": .bool(false)])
            ]))
            guard hello["protocolVersion"] == .string("1") else {
                throw BridgeClientError.invalidResponse("Host selected an unsupported protocol version.")
            }
            try environment.pairing.save(token: pairingToken, for: hostAddress)
            environment.preferences.set(hostAddress, forKey: "HarnessDesk.lastHost")
            hostID = hello["hostId"]?.stringValue ?? ""
            environment.preferences.set(hostAddress, forKey: "HarnessDesk.host." + hostID)
            notificationsSupported = hello["capabilities"]?["notifications"] == .string("1")
            if notificationsSupported { await NotificationManager.shared.restore(host: hostID, channel: client) }
            hostName = hello["hostName"]?.stringValue ?? hello["hostId"]?.stringValue ?? "Paired host"
            isConnected = true
            fileCapabilities = Set((hello["capabilities"]?.objectValue ?? [:]).filter { $0.value == .string("1") }.map(\.key))
            workspaces = fileCapabilities.isSuperset(of: ["filesList", "filesRead"]) ? (hello["workspaces"]?.arrayValue ?? []).compactMap(\.stringValue) : []
            terminals = (hello["terminals"]?.arrayValue ?? []).compactMap {
                guard let id = $0["terminalId"]?.stringValue, let session = $0["sessionId"]?.stringValue,
                      let pane = $0["paneId"]?.stringValue, let herdr = $0["herdrSession"]?.stringValue else { return nil }
                return RemoteTerminal(id: id, sessionID: session, paneID: pane, herdrSession: herdr)
            }
            guard let definitions = hello["adapters"]?.arrayValue else {
                throw BridgeClientError.invalidResponse("Host response omitted the adapter list.")
            }
            adapterDefinitions = definitions
            await reloadCatalog(control: client, controlURL: controlURL)
        } catch {
            errorMessage = error.localizedDescription
            isConnected = false
            await closeConnections()
        }
        isConnecting = false
    }

    /// Relist on the existing ACP channels. A catalog failure must never terminate a task.
    public func refreshSessions() async {
        guard !isConnecting, isConnected, let control, let connectedURL else { return }
        isConnecting = true
        errorMessage = nil
        await reloadCatalog(control: control, controlURL: connectedURL)
        isConnecting = false
    }

    private func reloadCatalog(control: JSONRPCClient, controlURL: URL) async {
        var refreshed: [HarnessAdapter] = []
        for definition in adapterDefinitions {
            let adapter = await loadSessions(for: definition, control: control, controlURL: controlURL)
            refreshed.append(adapter)
        }
        adapters = refreshed
    }

    public func disconnect() {
        let currentControl = control
        let currentChannels = Array(agentChannels.values)
        let currentIDs = Array(connectionIDs.values)
        for adapter in connectionIDs.keys { ACPConnectionIdentity.forget(key: connectionStorageKey(adapter)) }
        connectionIDs.removeAll()
        control = nil
        agentChannels.removeAll()
        agentCapabilities.removeAll()
        Task {
            for id in currentIDs {
                _ = try? await currentControl?.call("acp/close", params: .object(["connectionId": .string(id)]), timeout: .seconds(2))
            }
            await currentControl?.close()
            for channel in currentChannels { await channel.close() }
        }
        isConnected = false
        hostName = nil
        adapters = []
        adapterDefinitions = []
        workspaces = []
        terminals = []
        errorMessage = nil
    }

    public func enableNotifications() async {
        guard environment.permitsConnections else { return }
        if notificationsSupported, let control { await NotificationManager.shared.enable(host: hostID, channel: control) }
    }

    public func disableNotifications() async {
        guard environment.permitsConnections else { return }
        if let control { await NotificationManager.shared.revoke(host: hostID, channel: control) }
    }

    public func open(_ route: NotificationRoute) async {
        guard environment.permitsConnections else { return }
        if hostID != route.hostID || !isConnected {
            guard let address = environment.preferences.string(forKey: "HarnessDesk.host." + route.hostID) else {
                errorMessage = "The notification refers to an unpaired host."
                return
            }
            do { pairingToken = try environment.pairing.token(for: address) ?? "" }
            catch { errorMessage = error.localizedDescription; return }
            hostAddress = address
            await connect()
        }
        selectedSession = adapters.flatMap(\.sessions).first { $0.harnessId == route.harnessID && $0.sessionId == route.sessionID }
        if selectedSession == nil { errorMessage = "The notified session is unavailable or no longer listed." }
    }

    public func terminal(_ terminal: RemoteTerminal) -> RemoteTerminalModel? {
        guard let control, let connectedURL else { return nil }
        return RemoteTerminalModel(terminal: terminal, control: control, origin: connectedURL, token: connectedToken)
    }

    public func files(in workspace: String) -> WorkspaceFilesModel? {
        guard workspaces.contains(workspace), let control else { return nil }
        return WorkspaceFilesModel(workspace: workspace, channel: control, capabilities: fileCapabilities)
    }

    public func transcript(for session: HarnessSession) -> SessionTranscriptModel? {
        guard agentCapabilities[session.harnessId]?["loadSession"] == .bool(true),
              let channel = agentChannels[session.harnessId] else { return nil }
        let metadata = agentCapabilities[session.harnessId]?["_meta"]
        let key = ["jcode.interactionController", "io.phenotype/interactionController"].first { metadata?[$0] == .bool(true) }
        return SessionTranscriptModel(session: session, channel: channel, hostID: hostID.isEmpty ? nil : hostID, controllerKey: key, imageAttachments: agentCapabilities[session.harnessId]?["promptCapabilities"]?["image"] == .bool(true), embeddedAttachments: agentCapabilities[session.harnessId]?["promptCapabilities"]?["embeddedContext"] == .bool(true))
    }

    public var deviceId: String {
        let key = "HarnessDesk.deviceId"
        if let existing = environment.preferences.string(forKey: key) { return existing }
        let created = UUID().uuidString
        environment.preferences.set(created, forKey: key)
        return created
    }

    func connectionStorageKey(_ adapter: String) -> String {
        "HarnessDesk.connection." + hostAddress + "." + adapter
    }

    private func closeConnections() async {
        for adapter in connectionIDs.keys { ACPConnectionIdentity.forget(key: connectionStorageKey(adapter)) }
        for id in connectionIDs.values {
            _ = try? await control?.call("acp/close", params: .object(["connectionId": .string(id)]), timeout: .seconds(2))
        }
        connectionIDs.removeAll()
        await control?.close()
        control = nil
        for channel in agentChannels.values { await channel.close() }
        agentChannels.removeAll()
        agentCapabilities.removeAll()
    }

    private func makeControlURL(_ input: String) throws -> URL {
        let text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard var components = URLComponents(string: text),
              let scheme = components.scheme?.lowercased(),
              ["ws", "wss"].contains(scheme),
              components.host != nil, components.user == nil, components.password == nil else {
            throw BridgeClientError.invalidAddress
        }
        if scheme == "ws", !["localhost", "127.0.0.1", "::1", "[::1]"].contains(components.host!.lowercased()) {
            throw BridgeClientError.invalidResponse("Remote hosts require a trusted wss:// TLS connection.")
        }
        if !components.path.hasSuffix("/control/v1") {
            let basePath = components.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            components.path = "/" + [basePath, "control/v1"].filter { !$0.isEmpty }.joined(separator: "/")
        }
        guard let url = components.url else { throw BridgeClientError.invalidAddress }
        return url
    }
}

public enum BridgeClientError: LocalizedError {
    case invalidAddress
    case invalidResponse(String)

    public var errorDescription: String? {
        switch self {
        case .invalidAddress: return "Enter a ws:// or wss:// host URL."
        case .invalidResponse(let message): return message
        }
    }
}
