import Foundation
import Observation
import SwiftUI
import UniformTypeIdentifiers

public struct TranscriptEntry: Identifiable {
    public let id = UUID()
    public let kind: String
    public let text: String
}

@MainActor
@Observable
public final class SessionTranscriptModel {
    public let session: HarnessSession
    public let hostID: String?
    public private(set) var entries: [TranscriptEntry] = []
    public private(set) var status = "Not loaded"
    public private(set) var error: String?
    public var draft = ""
    public var attachments: [PromptAttachment] = []
    public let imageAttachments: Bool
    public let embeddedAttachments: Bool
    public private(set) var controlled = false
    public private(set) var sending = false
    public private(set) var acquiring = false
    public private(set) var pending: [PendingInteraction] = []
    public private(set) var decisionDelivery: [String: DecisionDeliveryState] = [:]
    public let controllerKey: String?
    private let channel: JSONRPCClient
    private var observer: Task<Void, Never>?
    private var locallyDismissed: Set<String> = []

    public init(session: HarnessSession, channel: JSONRPCClient, hostID: String? = nil, controllerKey: String? = nil, imageAttachments: Bool = false, embeddedAttachments: Bool = false) {
        self.imageAttachments = imageAttachments
        self.embeddedAttachments = embeddedAttachments
        self.controllerKey = controllerKey
        self.hostID = hostID
        self.session = session
        self.channel = channel
    }

    public func load() async {
        guard observer == nil else { return }
        entries = []
        error = nil
        status = "Loading history"
        let (restored, alreadyLoaded, events) = await channel.transcriptEvents(sessionID: session.sessionId)
        entries = restored.map { TranscriptEntry(kind: $0.kind, text: $0.text) }
        controlled = false
        await restoreDecisions()
        observer = Task { [weak self] in
            for await event in events {
                guard !Task.isCancelled else { return }
                await self?.receive(event)
            }
            guard !Task.isCancelled else { return }
            self?.status = "Disconnected"
            self?.controlled = false
            // Retain unresolved decisions for visible delivery uncertainty after disconnect.
        }
        if alreadyLoaded {
            status = "Restored - view only"
            return
        }
        // Incomplete prior history loads are replaced by a fresh authoritative load.
        entries = []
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
            let result = try await channel.call("session/load", params: .object([
                "sessionId": .string(session.sessionId), "cwd": .string(session.cwd),
                "mcpServers": .array([]), "_meta": .object([controllerKey: .bool(true)])
            ]))
            controlled = result["_meta"]?[controllerKey] == .bool(true)
            status = controlled ? "Control acquired" : "View only - control not granted"
            await restoreDecisions()
        } catch { self.error = error.localizedDescription; controlled = false }
    }

    public func attach(_ urls: [URL]) {
        do {
            guard urls.count <= 2 - attachments.count else {
                throw BridgeClientError.invalidResponse("Attach up to two files per prompt.")
            }
            let added = try urls.map { try PromptAttachment.load($0, images: imageAttachments, embedded: embeddedAttachments) }
            attachments += added
        } catch { self.error = error.localizedDescription }
    }

    public func send() async {
        guard controlled, !sending, !draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !attachments.isEmpty else { return }
        let text = draft
        let submittedAttachments = attachments
        let blocks = (text.isEmpty ? [] : [JSONValue.object(["type": .string("text"), "text": .string(text)])]) + submittedAttachments.map(\.content)
        guard ((try? JSONEncoder().encode(JSONValue.array(blocks)).count) ?? Int.max) < 900_000 else {
            error = "The prompt and attachments exceed the connection size limit."
            return
        }
        sending = true
        defer { sending = false }
        do {
            let result = try await channel.call("session/prompt", params: .object([
                "sessionId": .string(session.sessionId),
                "prompt": .array(blocks)
            ]), timeout: nil)
            pending = []
            await channel.clearRequests(sessionID: session.sessionId)
            status = result["stopReason"]?.stringValue ?? "Turn finished"
            if draft == text { draft = "" }
            attachments.removeAll { item in submittedAttachments.contains(where: { $0.id == item.id }) }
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
        locallyDismissed.insert(request.id)
        pending.removeAll { $0.id == request.id }
    }

    public func canRespond(to request: PendingInteraction) -> Bool {
        controlled && !acquiring && decisionDelivery[request.id] == nil
            && pending.contains(where: { $0.id == request.id })
            && (request.expiresAt.map { $0 > Date() } ?? true)
    }

    public func respond(_ request: PendingInteraction, result: JSONValue) async {
        guard request.expiresAt.map({ $0 > Date() }) ?? true else { dismissRequest(request); return }
        guard canRespond(to: request) else { return }
        decisionDelivery[request.id] = .sending
        do {
            try await channel.respond(to: request, sessionID: session.sessionId, result: result)
            pending.removeAll { $0.id == request.id }
            decisionDelivery.removeValue(forKey: request.id)
            status = "Decision submitted"
        } catch {
            let state = await channel.deliveryState(for: request)
            if state == .pending { decisionDelivery.removeValue(forKey: request.id) }
            else { decisionDelivery[request.id] = state }
            self.error = state == .uncertain
                ? "Decision delivery is uncertain. Check the original request on the host; automatic retry is blocked."
                : error.localizedDescription
        }
    }

    public func stop() {
        observer?.cancel()
        observer = nil
    }

    private func restoreDecisions() async {
        let retained = await channel.pendingDecisions(sessionID: session.sessionId)
        guard !Task.isCancelled else { return }
        pending = retained.map(\.0).filter { !locallyDismissed.contains($0.id) }
        decisionDelivery = Dictionary(uniqueKeysWithValues: retained.compactMap { request, state in
            state == .pending ? nil : (request.id, state)
        })
    }

    private func receive(_ event: JSONRPCMessage) async {
        if PendingInteraction(event: event, sessionID: session.sessionId) != nil {
            await restoreDecisions()
            return
        }
        guard event.method == "session/update",
              event.params?["sessionId"]?.stringValue == session.sessionId,
              let update = event.params?["update"],
              let kind = update["sessionUpdate"]?.stringValue else { return }
        if let key = controllerKey, update["_meta"]?[key] == .bool(false) {
            controlled = false
            await restoreDecisions()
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
    @State private var choosingAttachment = false

    public var body: some View {
        VStack(alignment: .leading) {
            VStack(alignment: .leading, spacing: 4) {
                Text("\(model.session.harnessName) · \(model.session.harnessId)").font(.headline)
                contextLine("Host", model.hostID)
                contextLine("Session", model.session.sessionId)
                contextLine("Workspace", model.session.cwd)
                contextLine("Terminal / pane", nil)
                Label(controlStatus, systemImage: model.controlled ? "lock.open" : "eye")
                    .font(.caption).foregroundStyle(.secondary)
                Text(model.status).font(.caption2).foregroundStyle(.secondary)
            }
            if let error = model.error { Text(error).foregroundStyle(.red) }
            if let request = model.pending.first {
                InteractionView(request: request, answersEnabled: model.canRespond(to: request),
                                allowsLocalDismiss: model.decisionDelivery[request.id] == .uncertain, dismiss: { model.dismissRequest(request) }) { result in
                    Task { await model.respond(request, result: result) }
                }
                if let state = model.decisionDelivery[request.id] {
                    Text(state == .sending ? "Submitting decision..." : "Delivery uncertain - check the original request on the host.")
                        .foregroundStyle(.secondary)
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
                ForEach(model.attachments) { attachment in
                    HStack {
                        Text("\(attachment.name) (\(attachment.bytes) bytes)").font(.caption)
                        Button("Remove") { model.attachments.removeAll { $0.id == attachment.id } }.disabled(model.sending)
                    }
                }
                HStack {
                    if model.imageAttachments || model.embeddedAttachments {
                        Button("Attach file") { choosingAttachment = true }.disabled(model.sending)
                    }
                    Button("Send") { Task { await model.send() } }
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(model.sending || (model.draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && model.attachments.isEmpty))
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
        .fileImporter(isPresented: $choosingAttachment, allowedContentTypes: model.embeddedAttachments ? [.data] : [.image], allowsMultipleSelection: true) { result in
            if case .success(let urls) = result { model.attach(urls) }
        }
    }

    private func label(_ kind: String) -> String {
        switch kind {
        case "user_message_chunk": return "You"
        case "agent_message_chunk": return "Agent"
        case "agent_thought_chunk": return "Reasoning"
        default: return "Tool"
        }
    }

    private var controlStatus: String {
        if model.controlled { return "Control held by this client" }
        if model.acquiring { return "Requesting control" }
        if model.controllerKey != nil { return "View only · control request available" }
        return "View only · control unavailable"
    }

    private func contextLine(_ label: String, _ value: String?) -> some View {
        LabeledContent(label, value: value.flatMap { $0.isEmpty ? nil : $0 } ?? "Unavailable")
            .font(.caption).textSelection(.enabled)
    }
}
