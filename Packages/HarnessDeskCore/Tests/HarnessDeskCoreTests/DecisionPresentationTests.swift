import Foundation
import Testing
@testable import HarnessDeskCore

@Suite @MainActor struct DecisionPresentationTests {
    actor Sender {
        var attempts = 0
        func fail(_ frame: String) throws {
            attempts += 1
            throw URLError(.networkConnectionLost)
        }
    }

    let session = HarnessSession(harnessId: "fixture", harnessName: "Fixture", sessionId: "owned",
                                 cwd: "/tmp/owned", title: nil, updatedAt: nil)

    func original(id: String = "original-question", expiry: Date? = nil) -> JSONRPCMessage {
        var params: [String: JSONValue] = [
            "_meta": .object(["io.phenotype/sessionId": .string("owned")]),
            "message": .string("Original actor question")
        ]
        if let expiry { params["expiresAt"] = .number(expiry.timeIntervalSince1970) }
        return JSONRPCMessage(id: .string(id), method: "elicitation/create", params: .object(params))
    }

    func retainUncertain(_ event: JSONRPCMessage, channel: JSONRPCClient) async throws -> PendingInteraction {
        let request = try #require(PendingInteraction(event: event, sessionID: "owned"))
        await channel.recordIncomingRequest(event)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "owned", result: .string("answer"))
        }
        return request
    }

    @Test func uncertaintySurvivesStopReopenAndNewModelWithoutControl() async throws {
        let sender = Sender()
        let channel = JSONRPCClient(decisionSender: { try await sender.fail($0) })
        let request = try await retainUncertain(original(), channel: channel)
        let model = SessionTranscriptModel(session: session, channel: channel, controllerKey: "control")
        // No live socket: history load fails, but unresolved delivery must still be visible.
        await model.load()
        #expect(model.pending.first?.requestID == request.requestID)
        #expect(model.pending.first?.params == request.params)
        #expect(model.decisionDelivery[request.id] == .uncertain)
        #expect(!model.controlled)
        #expect(!model.canRespond(to: request))
        await model.respond(request, result: .string("duplicate"))
        model.stop()
        await model.load()
        #expect(model.pending.first?.requestID == request.requestID)
        #expect(model.decisionDelivery[request.id] == .uncertain)
        model.stop()
        let reopened = SessionTranscriptModel(session: session, channel: channel)
        await reopened.load()
        #expect(reopened.pending.first?.requestID == request.requestID)
        #expect(reopened.decisionDelivery[request.id] == .uncertain)
        #expect(!reopened.canRespond(to: request))
        #expect(await sender.attempts == 1)
        reopened.stop()
    }

    @Test func requestingControlDoesNotDiscardOriginalUncertainCallback() async throws {
        let sender = Sender()
        let channel = JSONRPCClient(decisionSender: { try await sender.fail($0) })
        let request = try await retainUncertain(original(), channel: channel)
        let model = SessionTranscriptModel(session: session, channel: channel, controllerKey: "control")
        await model.load()
        await model.takeControl() // disconnected control attempt must not clear the original
        #expect(await channel.requests().first?.id == request.requestID)
        #expect(model.pending.first?.requestID == request.requestID)
        #expect(model.decisionDelivery[request.id] == .uncertain)
        #expect(!model.canRespond(to: request))
        #expect(await sender.attempts == 1)
        model.stop()
    }

    @Test func expiredLocalDismissRevealsNextWithoutErasingNoRetryMarker() async throws {
        let sender = Sender()
        let channel = JSONRPCClient(decisionSender: { try await sender.fail($0) })
        let expiry = Date().addingTimeInterval(0.5)
        let request = try await retainUncertain(original(id: "a", expiry: expiry), channel: channel)
        await channel.recordIncomingRequest(original(id: "b"))
        let model = SessionTranscriptModel(session: session, channel: channel)
        await model.load()
        try await Task.sleep(for: .milliseconds(600))
        #expect(request.expiresAt.map { $0 <= Date() } == true)
        model.dismissRequest(request)
        #expect(model.pending.count == 1)
        #expect(model.pending.first?.requestID == .string("b"))
        #expect(await channel.requests().count == 2)
        #expect(await channel.deliveryState(for: request) == .uncertain)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "owned", result: .string("duplicate"))
        }
        model.stop()
        await model.load()
        #expect(model.pending.count == 1)
        #expect(model.pending.first?.requestID == .string("b"))
        #expect(await sender.attempts == 1)
        model.stop()
    }

    @Test func pendingQuestionIsVisibleButCannotAnswerWithoutControl() async throws {
        let sender = Sender()
        let channel = JSONRPCClient(decisionSender: { try await sender.fail($0) })
        let event = original()
        let request = try #require(PendingInteraction(event: event, sessionID: "owned"))
        await channel.recordIncomingRequest(event)
        let model = SessionTranscriptModel(session: session, channel: channel)
        await model.load()
        #expect(model.pending.first?.requestID == request.requestID)
        #expect(!model.canRespond(to: request))
        await model.respond(request, result: .string("forbidden"))
        #expect(await sender.attempts == 0)
        #expect(await channel.requests().first?.id == request.requestID)
        model.stop()
    }
}
