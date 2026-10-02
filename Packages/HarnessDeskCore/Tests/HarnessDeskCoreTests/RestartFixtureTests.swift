import Foundation
import Darwin
import Testing
@testable import HarnessDeskCore

struct RestartFixtureTests {
    @Test(.enabled(if: ProcessInfo.processInfo.environment["HARNESSDESK_RESTART_ROOT"] != nil))
    func clientProcessRestartReplaysOnlyUnappliedEvents() async throws {
        let root = URL(fileURLWithPath: try #require(ProcessInfo.processInfo.environment["HARNESSDESK_RESTART_ROOT"]))
        let phase = ProcessInfo.processInfo.environment["HARNESSDESK_RESTART_PHASE"] ?? "before"
        let manifest = try JSONDecoder().decode([String: String].self,
            from: Data(contentsOf: root.appendingPathComponent("manifest.json")))
        let endpointText = try #require(manifest["endpoint"])
        let endpoint = try #require(URL(string: endpointText))
        #expect(endpoint.host == "127.0.0.1")
        let client = JSONRPCClient(url: endpoint, bearerToken: nil, replayable: true,
                                   checkpointURL: root.appendingPathComponent("client-state.json"))
        try await client.connect()
        let (snapshot, _, stream) = await client.transcriptEvents(sessionID: "synthetic-restart")
        if phase == "before" {
            Task { _ = try? await client.call("session/prompt", params: .object([
                "sessionId": .string("synthetic-restart"), "prompt": .array([])
            ]), timeout: .seconds(5)) }
        }
        var texts = snapshot.map(\.text)
        if phase == "before" || texts.count < 2 {
            var iterator = stream.makeAsyncIterator()
            let event = try #require(await iterator.next())
            #expect(event.params?["sequence"] == .number(phase == "before" ? 1 : 2))
            texts.append(try #require(event.params?["update"]?["content"]?["text"]?.stringValue))
        }
        #expect(texts == (phase == "before" ? ["event-1"] : ["event-1", "event-2"]))
        if phase == "after" {
            try await Task.sleep(for: .milliseconds(100))
            #expect(!FileManager.default.fileExists(atPath: root.appendingPathComponent("unexpected-requests.jsonl").path))
            let host = try JSONDecoder().decode(JSONValue.self,
                from: Data(contentsOf: root.appendingPathComponent("host.json")))
            #expect(host["prompts"] == .number(1))
            #expect(host["sessions"] == .number(1))
            #expect(host["connectionId"]?.stringValue == manifest["connectionId"])
            let lines = try String(contentsOf: root.appendingPathComponent("connections.jsonl"), encoding: .utf8)
                .split(separator: "\n")
            #expect(lines.count == 2)
            let last = try #require(lines.last)
            let resumed = try JSONDecoder().decode(JSONValue.self, from: Data(last.utf8))
            #expect(resumed["after"] == .number(1))
        }
        if phase == "before" {
            try Data("event-1 applied; killing owned test process".utf8)
                .write(to: root.appendingPathComponent("killed-client"), options: .atomic)
            kill(getpid(), SIGKILL)
        }
        await client.close()
    }
}
