import Foundation
import Testing
@testable import HarnessDeskCore

struct ACPCheckpointTests {
    private func event(_ text: String) -> JSONRPCMessage {
        JSONRPCMessage(method: "session/update", params: .object([
            "sessionId": .string("synthetic-session"),
            "update": .object(["sessionUpdate": .string("agent_message_chunk"),
                               "content": .object(["text": .string(text)])])
        ]))
    }

    @Test func logicalConnectionIdentityIsDurableAndScoped() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let first = try ACPConnectionIdentity.loadOrCreate(root: root, key: "synthetic-host/agent")
        #expect(try ACPConnectionIdentity.loadOrCreate(root: root, key: "synthetic-host/agent") == first)
        #expect(try ACPConnectionIdentity.loadOrCreate(root: root, key: "other-host/agent") != first)
    }

    @Test func deliveredButUncommittedEventReplays() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = ACPCheckpointStore(url: root.appendingPathComponent("state"), endpoint: "ws://127.0.0.1/synthetic")
        let initial = try store.load()
        try store.save(initial)
        let attributes = try FileManager.default.attributesOfItem(atPath: store.url.path)
        #expect((attributes[.posixPermissions] as? NSNumber)?.intValue == 0o600)
        var applied = initial
        applied.apply(event("first"))
        #expect(throws: CheckpointError.self) {
            try store.save(applied, beforeCommit: { throw CheckpointError.invalid })
        }
        var restarted = try store.load()
        #expect(restarted.cursor == 0)
        #expect(restarted.transcripts.isEmpty)
        restarted.apply(event("first"))
        try store.save(restarted)
        #expect(try store.load().transcripts["synthetic-session"]?.map(\.text) == ["first"])
    }

    @Test func committedBeforeAcknowledgementRestoresWithoutDuplicate() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = ACPCheckpointStore(url: root.appendingPathComponent("state"), endpoint: "ws://127.0.0.1/connection-a")
        var state = try store.load()
        state.apply(event("first"))
        try store.save(state)
        var restarted = try store.load()
        #expect(restarted.cursor == 1)
        #expect(restarted.transcripts["wrong-session"] == nil)
        restarted.apply(event("second"))
        try store.save(restarted)
        #expect(try store.load().cursor == 2)
        #expect(try store.load().transcripts["synthetic-session"]?.map(\.text) == ["first", "second"])
        let wrong = ACPCheckpointStore(url: store.url, endpoint: "ws://127.0.0.1/connection-b")
        #expect(throws: CheckpointError.self) { try wrong.load() }
    }

    @Test @MainActor func restoredProjectionCannotRestoreControl() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let endpoint = URL(string: "ws://127.0.0.1:1/synthetic")!
        let store = ACPCheckpointStore(url: root.appendingPathComponent("state"), endpoint: endpoint.absoluteString)
        var state = try store.load()
        state.apply(event("first"))
        state.loadedSessions.insert("synthetic-session")
        try store.save(state)
        let client = JSONRPCClient(url: endpoint, bearerToken: nil, checkpointURL: store.url)
        try await client.connect()
        let session = HarnessSession(harnessId: "synthetic", harnessName: "Synthetic", sessionId: "synthetic-session", cwd: "/synthetic", title: nil, updatedAt: nil)
        let model = SessionTranscriptModel(session: session, channel: client, controllerKey: "synthetic.control")
        await model.load()
        #expect(model.entries.map(\.text) == ["first"])
        #expect(!model.controlled)
        #expect(model.pending.isEmpty)
        model.stop()
        await client.close()
    }
}
