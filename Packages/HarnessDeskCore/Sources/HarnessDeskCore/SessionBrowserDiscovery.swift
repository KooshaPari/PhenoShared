import Foundation

extension SessionBrowserModel {
    func loadSessions(for definition: JSONValue, control: JSONRPCClient, controlURL: URL) async -> HarnessAdapter {
        let id = definition["harnessId"]?.stringValue ?? ""
        let name = definition["displayName"]?.stringValue ?? id
        let version = definition["adapterVersion"]?.stringValue ?? "unknown"
        guard !id.isEmpty, definition["acp"]?["available"] == .bool(true) else {
            return HarnessAdapter(id: id, name: name, version: version, sessionListSupported: false, sessions: [], issue: "ACP is not available for this adapter.")
        }

        var unregisteredChannel: JSONRPCClient?
        do {
            if let channel = agentChannels[id], let capabilities = agentCapabilities[id] {
                return try await listSessions(id: id, name: name, version: version,
                                              channel: channel, capabilities: capabilities)
            }
            let storageKey = connectionStorageKey(id)
            let checkpointRoot = try ACPConnectionIdentity.root()
            var connectionID = try ACPConnectionIdentity.loadOrCreate(root: checkpointRoot, key: storageKey)
            var opened = try await control.call("acp/open", params: .object([
                "connectionId": .string(connectionID), "harnessId": .string(id), "mode": .string("browse")
            ]))
            if opened["ended"] == .bool(true) {
                _ = try await control.call("acp/close", params: .object(["connectionId": .string(connectionID)]))
                ACPConnectionIdentity.forget(key: storageKey)
                connectionID = try ACPConnectionIdentity.loadOrCreate(root: checkpointRoot, key: storageKey)
                opened = try await control.call("acp/open", params: .object([
                    "connectionId": .string(connectionID), "harnessId": .string(id), "mode": .string("browse")
                ]))
            }
            if let connectionID = opened["connectionId"]?.stringValue { connectionIDs[id] = connectionID }
            guard let endpointText = opened["endpoint"]?.stringValue,
                  let endpoint = URL(string: endpointText, relativeTo: controlURL)?.absoluteURL else {
                throw BridgeClientError.invalidResponse("Adapter returned no valid ACP endpoint.")
            }
            guard endpoint.host == controlURL.host, endpoint.port == controlURL.port,
                  endpoint.scheme == controlURL.scheme else {
                throw BridgeClientError.invalidResponse("ACP endpoint changed the paired host origin.")
            }
            guard UUID(uuidString: connectionID) != nil else {
                throw BridgeClientError.invalidResponse("Invalid persisted connection identity.")
            }
            let checkpointURL = checkpointRoot.appendingPathComponent(connectionID + ".json")
            let channel = JSONRPCClient(url: endpoint, bearerToken: opened["connectionToken"]?.stringValue ?? pairingToken, replayable: opened["replay"] == .bool(true), checkpointURL: checkpointURL)
            unregisteredChannel = channel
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
            agentCapabilities[id] = initialized["agentCapabilities"] ?? .object([:])
            unregisteredChannel = nil
            return try await listSessions(id: id, name: name, version: version, channel: channel,
                                          capabilities: initialized["agentCapabilities"] ?? .object([:]))
        } catch {
            // Only detach a socket whose initialization did not complete. Established channels
            // and their bridge children belong to the browser until explicit disconnect.
            await unregisteredChannel?.close()
            return HarnessAdapter(id: id, name: name, version: version, sessionListSupported: false, sessions: [], issue: error.localizedDescription, discoveryFailed: true)
        }
    }

    private func listSessions(id: String, name: String, version: String,
                              channel: JSONRPCClient, capabilities: JSONValue) async throws -> HarnessAdapter {
        let listing = capabilities["sessionCapabilities"]?["list"]
        guard listing != nil, listing != .bool(false) else {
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
    }
}
