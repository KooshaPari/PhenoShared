import Foundation
import Testing
@testable import HarnessDeskCore

@Suite struct DecisionDeliveryTests {
    actor Sender {
        var frames: [String] = []
        let fails: Bool
        init(fails: Bool = false) { self.fails = fails }
        func send(_ frame: String) throws {
            frames.append(frame)
            if fails { throw URLError(.networkConnectionLost) }
        }
    }

    func event(session: String = "original", id: JSONValue = .number(17),
               method: String = "session/request_permission") -> JSONRPCMessage {
        JSONRPCMessage(id: id, method: method, params: .object([
            "sessionId": .string(session), "message": .string("Original actor question")
        ]))
    }

    @Test func failedSendKeepsOriginalAndBlocksUncertainRetry() async throws {
        let sender = Sender(fails: true)
        let channel = JSONRPCClient(decisionSender: { try await sender.send($0) })
        let original = event()
        let request = try #require(PendingInteraction(event: original, sessionID: "original"))
        await channel.recordIncomingRequest(original)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "original", result: .string("allow"))
        }
        #expect(await channel.requests().count == 1)
        #expect(await channel.deliveryState(for: request) == .uncertain)
        // Replay of the original callback is not proof the prior response was rejected.
        await channel.recordIncomingRequest(original)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "original", result: .string("allow"))
        }
        #expect(await sender.frames.count == 1)
        #expect(await channel.requests().first?.id == .number(17))
    }

    @Test func successfulSendUsesExactOriginalCallbackForBothKinds() async throws {
        for method in ["session/request_permission", "elicitation/create"] {
            let sender = Sender()
            let channel = JSONRPCClient(decisionSender: { try await sender.send($0) })
            let original = event(id: .string("actor-original-42"), method: method)
            let request = try #require(PendingInteraction(event: original, sessionID: "original"))
            await channel.recordIncomingRequest(original)
            let result: JSONValue = .object(["action": .string("accept")])
            try await channel.respond(to: request, sessionID: "original", result: result)
            let frame = try #require(await sender.frames.first)
            let response = try JSONDecoder().decode(JSONRPCMessage.self, from: Data(frame.utf8))
            #expect(response.id == original.id)
            #expect(response.result == result)
            #expect(response.method == nil)
            #expect(await channel.requests().isEmpty)
            await #expect(throws: (any Error).self) {
                try await channel.respond(to: request, sessionID: "original", result: result)
            }
            #expect(await sender.frames.count == 1)
        }
    }

    @Test func staleSessionAndReusedIDNeverReachTransport() async throws {
        let sender = Sender()
        let channel = JSONRPCClient(decisionSender: { try await sender.send($0) })
        let original = event()
        let request = try #require(PendingInteraction(event: original, sessionID: "original"))
        await channel.recordIncomingRequest(original)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "other", result: .string("allow"))
        }
        await channel.clearRequests(sessionID: "original")
        await channel.recordIncomingRequest(event(session: "replacement"))
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "replacement", result: .string("allow"))
        }
        #expect(await sender.frames.isEmpty)
        #expect(await channel.requests().count == 1)
    }

    @Test func disconnectedPreflightPreservesRetryableOriginal() async throws {
        let channel = JSONRPCClient(url: URL(string: "ws://localhost")!, bearerToken: nil)
        let original = event()
        let request = try #require(PendingInteraction(event: original, sessionID: "original"))
        await channel.recordIncomingRequest(original)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "original", result: .string("allow"))
        }
        #expect(await channel.requests().count == 1)
        #expect(await channel.deliveryState(for: request) == .pending)
    }

    @Test func suspendedSendRetainsRequestAndRejectsConcurrentSubmission() async throws {
        actor Gate {
            var release: CheckedContinuation<Void, Never>?
            func send() async { await withCheckedContinuation { release = $0 } }
            func finish() { release?.resume(); release = nil }
        }
        let gate = Gate()
        let channel = JSONRPCClient(decisionSender: { _ in await gate.send() })
        let original = event()
        let request = try #require(PendingInteraction(event: original, sessionID: "original"))
        await channel.recordIncomingRequest(original)
        let submission = Task { try await channel.respond(to: request, sessionID: "original", result: .string("allow")) }
        while await channel.deliveryState(for: request) != .sending { await Task.yield() }
        #expect(await channel.requests().count == 1)
        await #expect(throws: (any Error).self) {
            try await channel.respond(to: request, sessionID: "original", result: .string("deny"))
        }
        while await gate.release == nil { await Task.yield() }
        await gate.finish()
        try await submission.value
        #expect(await channel.requests().isEmpty)
    }
}
