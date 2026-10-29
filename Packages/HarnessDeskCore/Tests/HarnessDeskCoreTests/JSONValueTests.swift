import Foundation
import Testing
@testable import HarnessDeskCore

struct JSONValueTests {
    @Test func preservesJSONRPCIdentifiersAndPayloads() throws {
        let data = Data(#"{"jsonrpc":"2.0","id":"17","method":"session/list","params":{"cwd":"/workspace","cursor":null}}"#.utf8)
        let message = try JSONDecoder().decode(JSONRPCMessage.self, from: data)

        #expect(message.id?.stringValue == "17")
        #expect(message.method == "session/list")
        #expect(message.params?["cwd"]?.stringValue == "/workspace")
        #expect(message.params?["cursor"] == .null)
    }

    @Test func encodesJSONRPCWithoutChangingIdentity() throws {
        let message = JSONRPCMessage(
            id: .string("same-request"),
            method: "session/prompt",
            params: .object(["sessionId": .string("persistent-session")])
        )
        let encoded = try JSONEncoder().encode(message)
        let decoded = try JSONDecoder().decode(JSONRPCMessage.self, from: encoded)

        #expect(decoded.id?.stringValue == "same-request")
        #expect(decoded.params?["sessionId"]?.stringValue == "persistent-session")
    }
}
