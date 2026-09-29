import Foundation
import Observation
import SwiftUI

public struct TranscriptEntry: Identifiable {
    public let id = UUID()
    public let kind: String
    public let text: String
}

@MainActor
@Observable
public final class SessionTranscriptModel {
    public let session: HarnessSession
    public private(set) var entries: [TranscriptEntry] = []
    public private(set) var status = "Not loaded"
    public private(set) var error: String?
    private let channel: JSONRPCClient
    private var observer: Task<Void, Never>?

    public init(session: HarnessSession, channel: JSONRPCClient) {
        self.session = session
        self.channel = channel
    }

    public func load() async {
        guard observer == nil else { return }
        entries = []
        error = nil
        status = "Loading history"
        let events = await channel.events()
        observer = Task { [weak self] in
            for await event in events {
                guard !Task.isCancelled else { return }
                self?.receive(event)
            }
            self?.status = "Disconnected"
        }
        do {
            _ = try await channel.call("session/load", params: .object([
                "sessionId": .string(session.sessionId),
                "cwd": .string(session.cwd),
                "mcpServers": .array([])
            ]))
            status = "Attached - view only"
        } catch {
            self.error = error.localizedDescription
            status = "Load failed"
            stop()
        }
    }

    public func stop() {
        observer?.cancel()
        observer = nil
    }

    private func receive(_ event: JSONRPCMessage) {
        guard event.method == "session/update",
              event.params?["sessionId"]?.stringValue == session.sessionId,
              let update = event.params?["update"],
              let kind = update["sessionUpdate"]?.stringValue else { return }
        switch kind {
        case "user_message_chunk", "agent_message_chunk", "agent_thought_chunk":
            if let text = update["content"]?["text"]?.stringValue {
                entries.append(TranscriptEntry(kind: kind, text: text))
            }
        case "tool_call", "tool_call_update":
            let title = update["title"]?.stringValue ?? update["toolCallId"]?.stringValue ?? "Tool"
            let state = update["status"]?.stringValue ?? "Update"
            entries.append(TranscriptEntry(kind: kind, text: "\(title): \(state)"))
        default: break
        }
    }
}

public struct SessionTranscriptView: View {
    @State var model: SessionTranscriptModel

    public var body: some View {
        VStack(alignment: .leading) {
            Text(model.session.harnessName).font(.headline)
            Text(model.session.sessionId).font(.caption).textSelection(.enabled)
            Text(model.status).foregroundStyle(.secondary)
            if let error = model.error { Text(error).foregroundStyle(.red) }
            if model.entries.isEmpty {
                ContentUnavailableView("No transcript received", systemImage: "text.bubble")
            } else {
                List(model.entries) { entry in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(label(entry.kind)).font(.caption).foregroundStyle(.secondary)
                        Text(entry.text).textSelection(.enabled)
                    }
                }
            }
        }
        .padding()
        .navigationTitle(model.session.title ?? "Session")
        .task { await model.load() }
        .onDisappear { model.stop() }
    }

    private func label(_ kind: String) -> String {
        switch kind {
        case "user_message_chunk": return "You"
        case "agent_message_chunk": return "Agent"
        case "agent_thought_chunk": return "Reasoning"
        default: return "Tool"
        }
    }
}
