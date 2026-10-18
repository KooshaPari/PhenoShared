import Foundation
import Testing
@testable import HarnessDeskCore

@Suite struct RemoteTerminalFocusTests {
    @Test func focusNeedsBothHostCapabilityAndThisTerminalReadiness() {
        func row(_ ready: JSONValue?) -> JSONValue {
            var fields: [String: JSONValue] = ["terminalId": .string("term"), "sessionId": .string("session"),
                "paneId": .string("w1:p1"), "herdrSession": .string("fixture")]
            fields["focusAvailable"] = ready
            return .object(fields)
        }
        let capabilities: JSONValue = .object(["terminalFocus": .string("1"), "terminalAttach": .string("1")])
        let fullyReady = RemoteTerminal.parse(row(.bool(true)), capabilities: capabilities)
        #expect(fullyReady?.focusAvailable == true)
        #expect(fullyReady?.attachAvailable == true)
        let attachOnly = RemoteTerminal.parse(row(.bool(false)), capabilities: .object(["terminalAttach": .string("1")]))
        #expect(attachOnly?.focusAvailable == false)
        #expect(attachOnly?.attachAvailable == true)
        let focusOnly = RemoteTerminal.parse(row(.bool(true)), capabilities: .object(["terminalFocus": .string("1")]))
        #expect(focusOnly?.focusAvailable == true)
        #expect(focusOnly?.attachAvailable == false)
        #expect(RemoteTerminal.parse(row(.bool(true)), capabilities: nil)?.focusAvailable == false)
        #expect(RemoteTerminal.parse(row(.bool(false)), capabilities: capabilities)?.focusAvailable == false)
        #expect(RemoteTerminal.parse(row(nil), capabilities: capabilities)?.focusAvailable == false)
        #expect(RemoteTerminal.parse(row(.string("1")), capabilities: capabilities)?.focusAvailable == false)
        #expect(RemoteTerminal.parse(.object([:]), capabilities: capabilities) == nil)
    }

    // CLIENT-CONTRACT sections 3/4: exact identity and negotiated controls.
    @MainActor @Test func focusRequiresCapabilityAndExactConfirmedPane() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }
        var fixture = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { fixture.deleteLastPathComponent() }
        fixture.appendPathComponent("tools/qualification/terminal_focus_host.py")
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
        process.arguments = [fixture.path, root.path]
        try process.run()
        defer { if process.isRunning { process.terminate() } }
        let manifest = root.appendingPathComponent("endpoint")
        for _ in 0..<1500 {
            if !process.isRunning { throw BridgeClientError.invalidResponse("Focus fixture exited before readiness.") }
            if FileManager.default.fileExists(atPath: manifest.path) { break }
            try await Task.sleep(for: .milliseconds(20))
        }
        let endpoint = try #require(URL(string: String(contentsOf: manifest, encoding: .utf8)))
        let control = JSONRPCClient(url: endpoint, bearerToken: nil)
        try await control.connect()
        do {
            func model(_ id: String, available: Bool = true) -> RemoteTerminalModel {
                let terminal = RemoteTerminal(id: id, sessionID: "session", paneID: "w1:p1",
                                              herdrSession: "fixture", focusAvailable: available)
                return RemoteTerminalModel(terminal: terminal, control: control, origin: endpoint, token: "")
            }
            let unavailable = model("unsupported", available: false)
            #expect(!unavailable.canFocus)
            await unavailable.focus()
            #expect(unavailable.focusStatus.isEmpty)
            #expect(try await control.call("fixture/state")["focuses"] == .number(0))
            let ready = model("good")
            await ready.focus()
            #expect(ready.focusStatus == "Focused host pane w1:p1")
            #expect(!ready.isFocusing)
            #expect(!ready.connected)
            #expect(!ready.inputEnabled)
            for id in ["wrong", "denied"] {
                let rejected = model(id)
                await rejected.focus()
                #expect(rejected.focusStatus.hasPrefix("Focus not confirmed:"))
                #expect(!rejected.focusStatus.contains("Focused host pane"))
                #expect(!rejected.isFocusing)
            }
            #expect(try await control.call("fixture/state")["focuses"] == .number(3))
            _ = try await control.call("fixture/shutdown")
            await control.close()
        } catch {
            _ = try? await control.call("fixture/shutdown")
            await control.close()
            throw error
        }
    }

    @MainActor @Test func attachCallsRequireNegotiatedCapabilityAndDoNotRequireFocus() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }
        var fixture = URL(fileURLWithPath: #filePath)
        for _ in 0..<5 { fixture.deleteLastPathComponent() }
        fixture.appendPathComponent("tools/qualification/terminal_focus_host.py")
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
        process.arguments = [fixture.path, root.path]
        try process.run()
        defer { if process.isRunning { process.terminate() } }
        let manifest = root.appendingPathComponent("endpoint")
        for _ in 0..<1500 {
            if !process.isRunning { throw BridgeClientError.invalidResponse("Attach fixture exited before readiness.") }
            if FileManager.default.fileExists(atPath: manifest.path) { break }
            try await Task.sleep(for: .milliseconds(20))
        }
        let endpoint = try #require(URL(string: String(contentsOf: manifest, encoding: .utf8)))
        let control = JSONRPCClient(url: endpoint, bearerToken: nil)
        try await control.connect()
        do {
            let deniedTerminal = RemoteTerminal(id: "denied", sessionID: "session", paneID: "w1:p1",
                                                herdrSession: "fixture", attachAvailable: false,
                                                focusAvailable: true)
            let denied = RemoteTerminalModel(terminal: deniedTerminal, control: control, origin: endpoint, token: "")
            #expect(denied.canFocus)
            #expect(!denied.canAttach)
            await denied.connect()
            #expect(denied.status.contains("did not negotiate terminalAttach"))
            #expect(try await control.call("fixture/state")["attaches"] == .number(0))

            let attachOnlyTerminal = RemoteTerminal(id: "allowed", sessionID: "session", paneID: "w1:p1",
                                                    herdrSession: "fixture", attachAvailable: true,
                                                    focusAvailable: false)
            let attachOnly = RemoteTerminalModel(terminal: attachOnlyTerminal, control: control,
                                                 origin: endpoint, token: "")
            #expect(attachOnly.canAttach)
            #expect(!attachOnly.canFocus)
            await attachOnly.connect()
            #expect(attachOnly.status == "Terminal identity or endpoint mismatch.")
            #expect(try await control.call("fixture/state")["attaches"] == .number(1))
            _ = try await control.call("fixture/shutdown")
            await control.close()
        } catch {
            _ = try? await control.call("fixture/shutdown")
            await control.close()
            throw error
        }
    }
}
