import Foundation
import Testing
@testable import HarnessDeskCore

@Suite struct SessionBrowserDiscoveryTests {
    // CLIENT-CONTRACT section 3: catalog discovery must preserve the active ACP connection.
    @MainActor @Test func relistingPreservesActiveChannelAndFailureCleanupOwnership() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }
        var fixture = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { fixture.deleteLastPathComponent() }
        fixture.appendPathComponent("tools/qualification/session_catalog_host.py")
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
        process.arguments = [fixture.path, root.path]
        try process.run()
        defer { if process.isRunning { process.terminate() } }
        let manifest = root.appendingPathComponent("endpoint")
        for _ in 0..<1500 {
            if !process.isRunning { throw BridgeClientError.invalidResponse("Catalog fixture exited before readiness.") }
            if FileManager.default.fileExists(atPath: manifest.path) { break }
            try await Task.sleep(for: .milliseconds(20))
        }
        let endpoint = try #require(URL(string: String(contentsOf: manifest, encoding: .utf8)))
        let control = JSONRPCClient(url: endpoint, bearerToken: nil)
        try await control.connect()
        do {
            let browser = SessionBrowserModel()
            // Unique origin isolates persisted connection identity from actual paired hosts.
            browser.hostAddress = endpoint.absoluteString
            browser.pairingToken = ""
            let definition: JSONValue = .object([
                "harnessId": .string("fixture"), "acp": .object(["available": .bool(true)])
            ])
            defer { ACPConnectionIdentity.forget(key: browser.connectionStorageKey("fixture")) }
            let first = await browser.loadSessions(for: definition, control: control, controlURL: endpoint)
            let channel = try #require(browser.agentChannels["fixture"])
            let identity = try #require(browser.connectionIDs["fixture"])
            browser.selectedSession = try #require(first.sessions.first)
            let pending = Task { try await channel.call("session/prompt", timeout: .seconds(10)) }
            for _ in 0..<100 {
                if try await channel.call("fixture/state")["prompts"] == .number(1) { break }
                try await Task.sleep(for: .milliseconds(10))
            }
            let refreshed = await browser.loadSessions(for: definition, control: control, controlURL: endpoint)
            #expect(refreshed.sessions.first?.sessionId == "active")
            let failed = await browser.loadSessions(for: definition, control: control, controlURL: endpoint)
            #expect(failed.issue != nil)
            #expect(failed.discoveryPresentation.state == .failed)
            #expect(failed.discoveryPresentation.title == "Could not load sessions")
            #expect(failed.discoveryPresentation.detail == failed.issue)
            #expect(browser.agentChannels["fixture"] === channel)
            #expect(browser.connectionIDs["fixture"] == identity)
            #expect(browser.selectedSession?.sessionId == "active")
            let state = try await channel.call("fixture/state")
            #expect(state["opens"] == .number(1))
            #expect(state["initializes"] == .number(1))
            #expect(state["attachments"] == .number(1))
            #expect(state["lists"] == .number(3))
            #expect(state["prompts"] == .number(1))
            #expect(state["closes"] == .number(0))
            // The failed third list leaves the same live channel usable for the next request.
            let recovered = await browser.loadSessions(for: definition, control: control, controlURL: endpoint)
            #expect(recovered.sessions.first?.sessionId == "active")
            #expect(recovered.issue == nil)
            #expect(recovered.discoveryPresentation.state == .available)
            _ = try await channel.call("fixture/complete")
            #expect(try await pending.value["stopReason"] == .string("end_turn"))
            _ = try await control.call("fixture/shutdown")
            await channel.close()
            await control.close()
        } catch {
            _ = try? await control.call("fixture/shutdown")
            await control.close()
            throw error
        }
    }
}
