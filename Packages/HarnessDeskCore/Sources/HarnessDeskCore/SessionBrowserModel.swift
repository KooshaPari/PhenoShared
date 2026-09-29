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
}

@MainActor
@Observable
public final class SessionBrowserModel {
    public var hostAddress = ""
    public var pairingToken = ""
    public private(set) var hostName: String?
    public private(set) var adapters: [HarnessAdapter] = []
    public private(set) var workspaces: [String] = []
    public private(set) var terminals: [RemoteTerminal] = []
    public private(set) var isConnecting = false
    public private(set) var isConnected = false
    public private(set) var errorMessage: String?

    private var control: JSONRPCClient?
    private var connectedURL: URL?
    private var connectedToken = ""
    private var fileCapabilities = Set<String>()
    private var agentCapabilities: [String: JSONValue] = [:]
    private var connectionIDs: [String: String] = [:]
    private var agentChannels: [String: JSONRPCClient] = [:]

    public init() {
        hostAddress = UserDefaults.standard.string(forKey: "HarnessDesk.lastHost") ?? ""
        if !hostAddress.isEmpty {
            do { pairingToken = try PairingStore.token(for: hostAddress) ?? "" }
            catch { errorMessage = error.localizedDescription }
        }
    }

    public func forgetHost() {
        disconnect()
        do {
            try PairingStore.forget(host: hostAddress)
            UserDefaults.standard.removeObject(forKey: "HarnessDesk.lastHost")
            pairingToken = ""
            hostAddress = ""
        } catch { errorMessage = error.localizedDescription }
    }

    public func connect() async {
        guard !isConnecting else { return }
        isConnecting = true
        isConnected = false
        errorMessage = nil
        adapters = []
        await closeConnections()

        do {
            let controlURL = try makeControlURL(hostAddress)
            let client = JSONRPCClient(url: controlURL, bearerToken: pairingToken)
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
            try PairingStore.save(token: pairingToken, for: hostAddress)
            UserDefaults.standard.set(hostAddress, forKey: "HarnessDesk.lastHost")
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
            for definition in definitions {
                let adapter = try await loadSessions(for: definition, control: client, controlURL: controlURL)
                adapters.append(adapter)
            }
        } catch {
            errorMessage = error.localizedDescription
            isConnected = false
            await closeConnections()
        }
        isConnecting = false
    }

    public func disconnect() {
        let currentControl = control
        let currentChannels = Array(agentChannels.values)
        let currentIDs = Array(connectionIDs.values)
        for adapter in connectionIDs.keys { UserDefaults.standard.removeObject(forKey: connectionStorageKey(adapter)) }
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
        workspaces = []
        terminals = []
        errorMessage = nil
    }

    private func loadSessions(for definition: JSONValue, control: JSONRPCClient, controlURL: URL) async throws -> HarnessAdapter {
        let id = definition["harnessId"]?.stringValue ?? ""
        let name = definition["displayName"]?.stringValue ?? id
        let version = definition["adapterVersion"]?.stringValue ?? "unknown"
        guard !id.isEmpty, definition["acp"]?["available"] == .bool(true) else {
            return HarnessAdapter(id: id, name: name, version: version, sessionListSupported: false, sessions: [], issue: "ACP is not available for this adapter.")
        }

        do {
            let storageKey = connectionStorageKey(id)
            var connectionID = UserDefaults.standard.string(forKey: storageKey) ?? UUID().uuidString
            var opened = try await control.call("acp/open", params: .object([
                "connectionId": .string(connectionID), "harnessId": .string(id), "mode": .string("browse")
            ]))
            if opened["ended"] == .bool(true) {
                _ = try await control.call("acp/close", params: .object(["connectionId": .string(connectionID)]))
                connectionID = UUID().uuidString
                opened = try await control.call("acp/open", params: .object([
                    "connectionId": .string(connectionID), "harnessId": .string(id), "mode": .string("browse")
                ]))
            }
            UserDefaults.standard.set(connectionID, forKey: storageKey)
            if let connectionID = opened["connectionId"]?.stringValue { connectionIDs[id] = connectionID }
            guard let endpointText = opened["endpoint"]?.stringValue,
                  let endpoint = URL(string: endpointText, relativeTo: controlURL)?.absoluteURL else {
                throw BridgeClientError.invalidResponse("Adapter returned no valid ACP endpoint.")
            }
            guard endpoint.host == controlURL.host, endpoint.port == controlURL.port,
                  endpoint.scheme == controlURL.scheme else {
                throw BridgeClientError.invalidResponse("ACP endpoint changed the paired host origin.")
            }
            let channel = JSONRPCClient(url: endpoint, bearerToken: opened["connectionToken"]?.stringValue ?? pairingToken, replayable: opened["replay"] == .bool(true))
            try await channel.connect()
            let initialized: JSONValue
            if let hello = opened["agentHello"], hello.objectValue != nil { initialized = hello }
            else { initialized = try await channel.call("initialize", params: .object([
                "protocolVersion": .number(1),
                "clientCapabilities": .object(["elicitation": .object(["form": .object([:])])]),
                "clientInfo": .object(["name": .string("HarnessDesk"), "version": .string(HarnessDeskBuild.version)])
            ]))
            }
            agentChannels[id] = channel
            agentCapabilities[id] = initialized["agentCapabilities"]
            let supportsList = initialized["agentCapabilities"]?["sessionCapabilities"]?["list"] != nil
            guard supportsList else {
                return HarnessAdapter(id: id, name: name, version: version, sessionListSupported: false, sessions: [], issue: "This agent does not advertise ACP session listing.")
            }
            var rows: [JSONValue] = []
            var cursor: String?
            var seen = Set<String>()
            repeat {
                let params: JSONValue = cursor.map { .object(["cursor": .string($0)]) } ?? .object([:])
                let result = try await channel.call("session/list", params: params)
                guard let page = result["sessions"]?.arrayValue else {
                    throw BridgeClientError.invalidResponse("Agent omitted sessions.")
                }
                rows.append(contentsOf: page)
                cursor = result["nextCursor"]?.stringValue
                if let cursor, !seen.insert(cursor).inserted {
                    throw BridgeClientError.invalidResponse("Agent repeated a pagination cursor.")
                }
            } while cursor != nil
            let sessions = rows.compactMap { row -> HarnessSession? in
                guard let sessionId = row["sessionId"]?.stringValue,
                      let cwd = row["cwd"]?.stringValue else { return nil }
                return HarnessSession(
                    harnessId: id,
                    harnessName: name,
                    sessionId: sessionId,
                    cwd: cwd,
                    title: row["title"]?.stringValue,
                    updatedAt: row["updatedAt"]?.stringValue
                )
            }
            return HarnessAdapter(id: id, name: name, version: version, sessionListSupported: true, sessions: sessions)
        } catch {
            return HarnessAdapter(id: id, name: name, version: version, sessionListSupported: false, sessions: [], issue: error.localizedDescription)
        }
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
        return SessionTranscriptModel(session: session, channel: channel, controllerKey: key)
    }

    public var deviceId: String {
        let key = "HarnessDesk.deviceId"
        if let existing = UserDefaults.standard.string(forKey: key) { return existing }
        let created = UUID().uuidString
        UserDefaults.standard.set(created, forKey: key)
        return created
    }

    private func connectionStorageKey(_ adapter: String) -> String {
        "HarnessDesk.connection." + hostAddress + "." + adapter
    }

    private func closeConnections() async {
        for adapter in connectionIDs.keys { UserDefaults.standard.removeObject(forKey: connectionStorageKey(adapter)) }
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
