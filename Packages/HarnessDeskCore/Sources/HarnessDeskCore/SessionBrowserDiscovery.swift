import Foundation

extension SessionBrowserModel {
    func loadSessions(for definition: JSONValue, control: JSONRPCClient, controlURL: URL) async throws -> HarnessAdapter {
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

}
