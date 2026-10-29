import Foundation
import Testing
@testable import HarnessDeskCore

@Suite struct AdapterInteractionTests {
    struct Manifest: Decodable {
        struct Adapter: Decodable {
            let harnessID: String
            let sessionID: String
            let controllerKey: String
            let questionPrompt: String
        }
        let controlURL: URL
        let tokenPath: String
        let deviceID: String
        let adapters: [Adapter]
    }

    @MainActor
    @Test(.enabled(if: ProcessInfo.processInfo.environment["HARNESSDESK_ACTOR_MANIFEST"] != nil))
    func nativeModelResolvesOriginalActorQuestion() async throws {
        let path = try #require(ProcessInfo.processInfo.environment["HARNESSDESK_ACTOR_MANIFEST"])
        let manifest = try JSONDecoder().decode(Manifest.self, from: Data(contentsOf: URL(fileURLWithPath: path)))
        try #require(manifest.controlURL.scheme == "ws")
        try #require(["127.0.0.1", "localhost", "::1"].contains(manifest.controlURL.host ?? ""))
        let token = try String(contentsOfFile: manifest.tokenPath, encoding: .utf8)
        let control = JSONRPCClient(url: manifest.controlURL, bearerToken: token)
        try await control.connect()
        do {
            _ = try await control.call("bridge/initialize", params: .object([
                "protocolVersions": .array([.string("1")]), "deviceId": .string(manifest.deviceID)
            ]))
            for adapter in manifest.adapters {
                try await witness(adapter, manifest: manifest, token: token, control: control)
            }
            await control.close()
        } catch {
            await control.close()
            throw error
        }
    }

    @MainActor
    private func witness(_ adapter: Manifest.Adapter, manifest: Manifest, token: String, control: JSONRPCClient) async throws {
        let connectionID = UUID().uuidString
        let opened = try await control.call("acp/open", params: .object([
            "connectionId": .string(connectionID), "harnessId": .string(adapter.harnessID), "mode": .string("browse")
        ]))
        let endpoint = try #require(opened["endpoint"]?.stringValue)
        let url = try #require(URL(string: endpoint, relativeTo: manifest.controlURL)?.absoluteURL)
        let channel = JSONRPCClient(url: url, bearerToken: token, replayable: true)
        try await channel.connect()
        do {
            let hello = try await channel.call("initialize", params: .object([
                "protocolVersion": .number(1),
                "clientCapabilities": .object(["elicitation": .object(["form": .object([:])])]),
                "clientInfo": .object(["name": .string("HarnessDesk native witness"), "version": .string("0.1")])
            ]))
            try #require(hello["agentCapabilities"]?["_meta"]?[adapter.controllerKey] == .bool(true))
            let listed = try await channel.call("session/list")
            let row = try #require(listed["sessions"]?.arrayValue?.first { $0["sessionId"] == .string(adapter.sessionID) })
            let cwd = try #require(row["cwd"]?.stringValue)
            let session = HarnessSession(harnessId: adapter.harnessID, harnessName: adapter.harnessID,
                                         sessionId: adapter.sessionID, cwd: cwd, title: nil, updatedAt: nil)
            let model = SessionTranscriptModel(session: session, channel: channel, controllerKey: adapter.controllerKey)
            await model.load()
            try #require(model.error == nil)
            await model.takeControl()
            try #require(model.controlled)
            model.draft = adapter.questionPrompt
            let submission = Task { await model.send() }
            for _ in 0..<600 {
                if !model.pending.isEmpty || model.error != nil { break }
                try await Task.sleep(for: .milliseconds(50))
            }
            guard let request = model.pending.first else {
                await channel.close()
                await submission.value
                model.stop()
                throw BridgeClientError.invalidResponse("No original question reached the native model: \(model.error ?? model.status)")
            }
            try #require(request.method == "elicitation/create")
            let schema = try #require(request.params["requestedSchema"])
            let fields = try #require(FormField.parse(schema))
            var answer: [String: JSONValue] = [:]
            for field in fields {
                answer[field.id] = try field.value(text: "HARNESSDESK_NATIVE_ANSWER", toggle: false, selected: [])
            }
            await model.respond(request, result: .object(["action": .string("accept"), "content": .object(answer)]))
            for _ in 0..<600 {
                if !model.sending { break }
                try await Task.sleep(for: .milliseconds(50))
            }
            if model.sending { await channel.close() }
            await submission.value
            try #require(model.error == nil)
            #expect(model.pending.isEmpty)
            #expect(model.draft.isEmpty)
            #expect(!model.entries.isEmpty)
            print("NATIVE_ACTOR_WITNESS \(adapter.harnessID): original request identity preserved; form validated; response completed; no UI capture")
            model.stop()
            await channel.close()
            _ = try await control.call("acp/close", params: .object(["connectionId": .string(connectionID)]))
        } catch {
            await channel.close()
            _ = try? await control.call("acp/close", params: .object(["connectionId": .string(connectionID)]))
            throw error
        }
    }
}
