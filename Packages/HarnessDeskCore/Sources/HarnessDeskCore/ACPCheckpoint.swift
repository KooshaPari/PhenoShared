import Foundation
import Darwin
import CryptoKit

struct PersistedTranscriptEntry: Codable, Identifiable, Equatable, Sendable {
    let id: String
    let kind: String
    let text: String
}

struct ACPCheckpoint: Codable, Sendable {
    let endpoint: String
    var cursor = 0
    var transcripts: [String: [PersistedTranscriptEntry]] = [:]
    var loadedSessions: Set<String> = []

    mutating func apply(_ message: JSONRPCMessage, loadedSession: String? = nil) {
        let next = cursor + 1
        if message.method == "session/update",
           let session = message.params?["sessionId"]?.stringValue,
           let update = message.params?["update"],
           let kind = update["sessionUpdate"]?.stringValue {
            var text: String?
            switch kind {
            case "user_message_chunk", "agent_message_chunk", "agent_thought_chunk":
                text = update["content"]?["text"]?.stringValue
            case "tool_call", "tool_call_update":
                let title = update["title"]?.stringValue ?? update["toolCallId"]?.stringValue ?? "Tool"
                text = "\(title): \(update["status"]?.stringValue ?? "Update")"
            default: break
            }
            if let text {
                transcripts[session, default: []].append(.init(id: String(next), kind: kind, text: text))
            }
        }
        if let loadedSession, message.error == nil, message.result != nil {
            loadedSessions.insert(loadedSession)
        }
        // Cursor and applied projection are encoded in the same atomic file.
        cursor = next
    }
}

struct ACPCheckpointStore: Sendable {
    let url: URL
    let endpoint: String

    func load() throws -> ACPCheckpoint {
        guard FileManager.default.fileExists(atPath: url.path) else { return ACPCheckpoint(endpoint: endpoint) }
        let data = try Data(contentsOf: url)
        guard data.count <= 16 * 1024 * 1024 else { throw CheckpointError.invalid }
        let state = try JSONDecoder().decode(ACPCheckpoint.self, from: data)
        guard state.endpoint == endpoint, state.cursor >= 0 else { throw CheckpointError.invalid }
        return state
    }

    func save(_ state: ACPCheckpoint, beforeCommit: (() throws -> Void)? = nil) throws {
        guard state.endpoint == endpoint else { throw CheckpointError.invalid }
        let data = try JSONEncoder().encode(state)
        guard data.count <= 16 * 1024 * 1024 else { throw CheckpointError.full }
        try Self.writeAtomically(data, to: url, beforeCommit: beforeCommit)
    }

    static func writeAtomically(_ data: Data, to url: URL, beforeCommit: (() throws -> Void)? = nil) throws {
        let directory = url.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true,
                                               attributes: [.posixPermissions: 0o700])
        let temporary = directory.appendingPathComponent(UUID().uuidString + ".pending")
        defer { try? FileManager.default.removeItem(at: temporary) }
        try data.write(to: temporary, options: .withoutOverwriting)
        try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: temporary.path)
        let handle = try FileHandle(forWritingTo: temporary)
        try handle.synchronize()
        try handle.close()
        try beforeCommit?()
        guard rename(temporary.path, url.path) == 0 else {
            throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO)
        }
        // No throwing operations after the atomic commit: memory must advance
        // with the committed unit even if a later acknowledgement never arrives.
    }
}

enum CheckpointError: Error { case invalid, full }


struct ACPConnectionIdentity {
    static func root() throws -> URL {
        try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                    appropriateFor: nil, create: true)
            .appendingPathComponent("HarnessDesk/ACP", isDirectory: true)
    }

    static func location(root: URL, key: String) -> URL {
        let hash = SHA256.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined()
        return root.appendingPathComponent(hash + ".connection")
    }

    static func loadOrCreate(root: URL, key: String) throws -> String {
        let url = location(root: root, key: key)
        if FileManager.default.fileExists(atPath: url.path) {
            let value = try String(contentsOf: url, encoding: .utf8)
            guard UUID(uuidString: value) != nil else { throw CheckpointError.invalid }
            return value
        }
        let value = UUID().uuidString
        try ACPCheckpointStore.writeAtomically(Data(value.utf8), to: url)
        return value
    }

    static func forget(key: String) {
        guard let root = try? root() else { return }
        try? FileManager.default.removeItem(at: location(root: root, key: key))
    }
}
