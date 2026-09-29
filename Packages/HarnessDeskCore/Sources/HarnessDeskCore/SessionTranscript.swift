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
    public var draft = ""
    public private(set) var controlled = false
    public private(set) var sending = false
    public private(set) var acquiring = false
    public private(set) var pending: [PendingInteraction] = []
    public let controllerKey: String?
    private let channel: JSONRPCClient
    private var observer: Task<Void, Never>?

    public init(session: HarnessSession, channel: JSONRPCClient, controllerKey: String? = nil) {
        self.controllerKey = controllerKey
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
            self?.controlled = false
            self?.pending = []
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

    public func takeControl() async {
        guard let controllerKey, !acquiring else { return }
        acquiring = true
        defer { acquiring = false }
        do {
            entries = []
            await channel.clearRequests(sessionID: session.sessionId)
            let result = try await channel.call("session/load", params: .object([
                "sessionId": .string(session.sessionId), "cwd": .string(session.cwd),
                "mcpServers": .array([]), "_meta": .object([controllerKey: .bool(true)])
            ]))
            controlled = result["_meta"]?[controllerKey] == .bool(true)
            status = controlled ? "Control acquired" : "View only - control not granted"
            if controlled { for request in await channel.requests() { receive(request) } }
        } catch { self.error = error.localizedDescription; controlled = false }
    }

    public func send() async {
        guard controlled, !sending, !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        let text = draft
        sending = true
        defer { sending = false }
        do {
            let result = try await channel.call("session/prompt", params: .object([
                "sessionId": .string(session.sessionId),
                "prompt": .array([.object(["type": .string("text"), "text": .string(text)])])
            ]), timeout: nil)
            pending = []
            await channel.clearRequests(sessionID: session.sessionId)
            status = result["stopReason"]?.stringValue ?? "Turn finished"
            if draft == text { draft = "" }
        } catch { self.error = "Prompt outcome is uncertain: \(error.localizedDescription)" }
    }

    public func cancel() async {
        guard controlled else { return }
        do {
            try await channel.notify("session/cancel", params: .object(["sessionId": .string(session.sessionId)]))
            status = "Cancellation requested"
        } catch { self.error = error.localizedDescription }
    }

    public func dismissRequest(_ request: PendingInteraction) {
        pending.removeAll { $0.id == request.id }
    }

    public func respond(_ request: PendingInteraction, result: JSONValue) async {
        guard request.expiresAt.map({ $0 > Date() }) ?? true else { dismissRequest(request); return }
        guard controlled, pending.contains(where: { $0.id == request.id }) else { return }
        pending.removeAll { $0.id == request.id }
        do {
            try await channel.respond(to: request.requestID, result: result)
            status = "Decision sent"
        } catch { self.error = error.localizedDescription }
    }

    public func stop() {
        observer?.cancel()
        observer = nil
    }

    private func receive(_ event: JSONRPCMessage) {
        if let interaction = PendingInteraction(event: event, sessionID: session.sessionId), controlled {
            if !pending.contains(where: { $0.id == interaction.id }) { pending.append(interaction) }
            return
        }
        guard event.method == "session/update",
              event.params?["sessionId"]?.stringValue == session.sessionId,
              let update = event.params?["update"],
              let kind = update["sessionUpdate"]?.stringValue else { return }
        if let key = controllerKey, update["_meta"]?[key] == .bool(false) {
            controlled = false
            pending = []
            Task { await channel.clearRequests(sessionID: session.sessionId) }
            status = "Control lost - view only"
        }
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
            if let request = model.pending.first {
                InteractionView(request: request, dismiss: { model.dismissRequest(request) }) { result in
                    Task { await model.respond(request, result: result) }
                }
            }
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
            if model.controlled {
                if #available(macOS 26.0, iOS 26.0, *) {
                    VoiceDraftView { text in model.draft += (model.draft.isEmpty ? "" : "\n") + text }
                }
                TextEditor(text: $model.draft).frame(minHeight: 80, maxHeight: 150)
                    .accessibilityLabel("Prompt draft")
                HStack {
                    Button("Send") { Task { await model.send() } }
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(model.sending || model.draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    if model.sending { Button("Cancel turn") { Task { await model.cancel() } } }
                }
            } else if model.controllerKey != nil {
                Button("Take control") { Task { await model.takeControl() } }.disabled(model.acquiring)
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
