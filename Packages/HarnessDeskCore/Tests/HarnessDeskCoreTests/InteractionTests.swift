import Foundation
import Testing
@testable import HarnessDeskCore

@Suite struct InteractionTests {
    @Test func requestIdentityAndSessionArePreserved() {
        let event = JSONRPCMessage(id: .number(7), method: "session/request_permission", params: .object([
            "sessionId": .string("owned"), "options": .array([
                .object(["optionId": .string("specific-choice"), "name": .string("Review and allow")])
            ])
        ]))
        let request = PendingInteraction(event: event, sessionID: "owned")
        #expect(request?.requestID == .number(7))
        #expect(request?.permissions.first?.id == "specific-choice")
        #expect(PendingInteraction(event: event, sessionID: "other") == nil)
    }

    @Test func formChoicesAndRequiredFieldsValidate() throws {
        let raw = #"{"type":"object","required":["answer"],"properties":{"answer":{"type":"array","minItems":1,"items":{"anyOf":[{"const":"0","title":"First"},{"const":"1","title":"Second"}]}}}}"#
        let schema = try JSONDecoder().decode(JSONValue.self, from: Data(raw.utf8))
        let field = try #require(FormField.parse(schema)?.first)
        #expect(try field.value(text: "", toggle: false, selected: ["1"]) == .array([.string("1")]))
        #expect(throws: (any Error).self) { try field.value(text: "", toggle: false, selected: []) }
    }

    @Test func secretFormsStayOnHost() {
        let schema: JSONValue = .object(["type": .string("object"), "properties": .object([
            "password": .object(["type": .string("string")])
        ])])
        #expect(FormField.parse(schema) == nil)
    }
}
