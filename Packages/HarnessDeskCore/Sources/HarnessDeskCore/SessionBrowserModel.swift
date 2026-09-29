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
    public private(set) var isConnecting = false
    public private(set) var isConnected = false
    public private(set) var errorMessage: String?

    private var control: JSONRPCClient?
    private var agentCapabilities: [String: JSONValue] = [:]
    private var agentChannels: [String: JSONRPCClient] = [:]

    public init() {}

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
            let hello = try await client.call("bridge/initialize", params: .object([
                "protocolVersions": .array([.string("1")]),
                "client": .object(["name": .string("HarnessDesk"), "version": .string(HarnessDeskBuild.version)]),
                "deviceId": .string(deviceId),
                "capabilities": .object(["eventReplay": .bool(false), "notifications": .bool(false)])
            ]))
            hostName = hello["hostName"]?.stringValue ?? hello["hostId"]?.stringValue ?? "Paired host"
            isConnected = true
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
        control = nil
        agentChannels.removeAll()
        agentCapabilities.removeAll()
        Task {
            await currentControl?.close()
            for channel in currentChannels { await channel.close() }
        }
        isConnected = false
        hostName = nil
        adapters = []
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
            let opened = try await control.call("acp/open", params: .object([
                "connectionId": .string(UUID().uuidString),
                "harnessId": .string(id),
                "mode": .string("browse")
            ]))
            guard let endpointText = opened["endpoint"]?.stringValue,
                  let endpoint = URL(string: endpointText, relativeTo: controlURL)?.absoluteURL else {
                throw BridgeClientError.invalidResponse("Adapter returned no valid ACP endpoint.")
            }
            guard endpoint.host == controlURL.host, endpoint.port == controlURL.port,
                  endpoint.scheme == controlURL.scheme else {
                throw BridgeClientError.invalidResponse("ACP endpoint changed the paired host origin.")
            }
            let channel = JSONRPCClient(url: endpoint, bearerToken: opened["connectionToken"]?.stringValue ?? pairingToken)
            try await channel.connect()
            let initialized = try await channel.call("initialize", params: .object([
                "protocolVersion": .number(1),
                "clientCapabilities": .object([:]),
                "clientInfo": .object(["name": .string("HarnessDesk"), "version": .string(HarnessDeskBuild.version)])
            ]))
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

    public func transcript(for session: HarnessSession) -> SessionTranscriptModel? {
        guard agentCapabilities[session.harnessId]?["loadSession"] == .bool(true),
              let channel = agentChannels[session.harnessId] else { return nil }
        return SessionTranscriptModel(session: session, channel: channel)
    }

    public var deviceId: String {
        let key = "HarnessDesk.deviceId"
        if let existing = UserDefaults.standard.string(forKey: key) { return existing }
        let created = UUID().uuidString
        UserDefaults.standard.set(created, forKey: key)
        return created
    }

    private func closeConnections() async {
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
              components.host != nil else {
            throw BridgeClientError.invalidAddress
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
