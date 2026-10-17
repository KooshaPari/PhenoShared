import Foundation

public struct JSONRPCMessage: Codable, Sendable {
    public var jsonrpc: String?
    public var id: JSONValue?
    public var method: String?
    public var params: JSONValue?
    public var result: JSONValue?
    public var error: JSONRPCFailure?

    public init(jsonrpc: String? = "2.0", id: JSONValue? = nil, method: String? = nil, params: JSONValue? = nil, result: JSONValue? = nil, error: JSONRPCFailure? = nil) {
        self.jsonrpc = jsonrpc
        self.id = id
        self.method = method
        self.params = params
        self.result = result
        self.error = error
    }
}

public struct JSONRPCFailure: Codable, Sendable, Error {
    public let code: Int
    public let message: String

    public init(code: Int, message: String) {
        self.code = code
        self.message = message
    }
}

public enum DecisionDeliveryState: Sendable {
    case pending, sending, uncertain
}

public actor JSONRPCClient {
    private var decisionDelivery: [String: DecisionDeliveryState] = [:]
    private var decisionSender: (@Sendable (String) async throws -> Void)?
    private let request: URLRequest
    private let replayable: Bool
    private let checkpointStore: ACPCheckpointStore?
    private var checkpoint: ACPCheckpoint?
    private var loadingSessions: [String: String] = [:]
    private var receivedFrames = 0
    private var reconnectAttempts = 0
    private var socket: URLSessionWebSocketTask?
    private var readTask: Task<Void, Never>?
    private var incomingRequests: [String: JSONRPCMessage] = [:]
    private var deadlines: [String: Task<Void, Never>] = [:]
    private var pending: [String: CheckedContinuation<JSONValue, Error>] = [:]
    private var listeners: [UUID: AsyncStream<JSONRPCMessage>.Continuation] = [:]

    public init(url: URL, bearerToken: String?, replayable: Bool = false, checkpointURL: URL? = nil) {
        self.replayable = replayable
        self.checkpointStore = checkpointURL.map { ACPCheckpointStore(url: $0, endpoint: url.absoluteString) }
        var request = URLRequest(url: url)
        request.timeoutInterval = 20
        if let bearerToken, !bearerToken.isEmpty {
            request.setValue("Bearer \(bearerToken)", forHTTPHeaderField: "Authorization")
        }
        self.request = request
    }

    public func connect() throws {
        guard socket == nil else { return }
        var initial = request
        if let checkpointStore {
            let restored = try checkpointStore.load()
            checkpoint = restored
            receivedFrames = restored.cursor
            if var parts = URLComponents(url: request.url!, resolvingAgainstBaseURL: false) {
                var query = parts.queryItems ?? []
                query.removeAll { $0.name == "after" }
                query.append(URLQueryItem(name: "after", value: String(receivedFrames)))
                parts.queryItems = query
                initial.url = parts.url
            }
        }
        let task = URLSession.shared.webSocketTask(with: initial)
        socket = task
        task.resume()
        readTask = Task { [weak self] in
            await self?.readMessages()
        }
    }

    public func events() -> AsyncStream<JSONRPCMessage> {
        let id = UUID()
        let (stream, continuation) = AsyncStream.makeStream(of: JSONRPCMessage.self)
        listeners[id] = continuation
        for request in incomingRequests.values { continuation.yield(request) }
        continuation.onTermination = { [weak self] _ in
            Task { await self?.removeListener(id) }
        }
        return stream
    }

    func transcriptEvents(sessionID: String) -> ([PersistedTranscriptEntry], Bool, AsyncStream<JSONRPCMessage>) {
        // Snapshot and listener registration share one actor turn: no event gap.
        let stream = events()
        return (checkpoint?.transcripts[sessionID] ?? [],
                checkpoint?.loadedSessions.contains(sessionID) ?? false, stream)
    }

    public func call(_ method: String, params: JSONValue = .object([:]), timeout: Duration? = .seconds(30)) async throws -> JSONValue {
        guard let socket else { throw URLError(.notConnectedToInternet) }
        let id = UUID().uuidString
        if method == "session/load", let sessionID = params["sessionId"]?.stringValue {
            if var next = checkpoint, let checkpointStore {
                next.transcripts[sessionID] = []
                next.loadedSessions.remove(sessionID)
                try checkpointStore.save(next)
                checkpoint = next
            }
            loadingSessions[id] = sessionID
        }
        let message = JSONRPCMessage(id: .string(id), method: method, params: params)
        let data = try JSONEncoder().encode(message)
        return try await withCheckedThrowingContinuation { continuation in
            pending[id] = continuation
            if let timeout {
                deadlines[id] = Task { [weak self] in
                    do { try await Task.sleep(for: timeout) } catch { return }
                    await self?.failRequest(id, error: URLError(.timedOut))
                }
            }
            Task { [weak self] in
                do {
                    try await socket.send(.string(String(decoding: data, as: UTF8.self)))
                } catch {
                    await self?.failRequest(id, error: error)
                }
            }
        }
    }

    public func notify(_ method: String, params: JSONValue = .object([:])) async throws {
        guard let socket else { throw URLError(.notConnectedToInternet) }
        let message = JSONRPCMessage(method: method, params: params)
        try await socket.send(.string(String(decoding: try JSONEncoder().encode(message), as: UTF8.self)))
    }

    // Internal transport seam exercises the same response path without a live actor.
    init(decisionSender: @escaping @Sendable (String) async throws -> Void) {
        request = URLRequest(url: URL(string: "ws://localhost")!)
        replayable = false
        checkpointStore = nil
        self.decisionSender = decisionSender
    }

    func recordIncomingRequest(_ message: JSONRPCMessage) {
        guard let id = message.id else { return }
        incomingRequests[requestKey(id)] = message
    }

    public func deliveryState(for request: PendingInteraction) -> DecisionDeliveryState {
        decisionDelivery[requestKey(request.requestID)] ?? .pending
    }

    func pendingDecisions(sessionID: String) -> [(PendingInteraction, DecisionDeliveryState)] {
        incomingRequests.values.compactMap { event in
            guard let request = PendingInteraction(event: event, sessionID: sessionID) else { return nil }
            return (request, deliveryState(for: request))
        }.sorted { $0.0.id < $1.0.id }
    }

    public func respond(to request: PendingInteraction, sessionID: String, result: JSONValue) async throws {
        let key = requestKey(request.requestID)
        guard let original = incomingRequests[key],
              let current = PendingInteraction(event: original, sessionID: sessionID),
              current.method == request.method, current.params == request.params,
              current.expiresAt.map({ $0 > Date() }) ?? true else {
            throw BridgeClientError.invalidResponse("The original decision is no longer pending for this session.")
        }
        guard decisionDelivery[key] == nil else {
            throw BridgeClientError.invalidResponse("Decision delivery is pending or uncertain. Check the original request on the host before continuing.")
        }
        guard socket != nil || decisionSender != nil else { throw URLError(.notConnectedToInternet) }
        let message = JSONRPCMessage(id: request.requestID, result: result)
        let text = String(decoding: try JSONEncoder().encode(message), as: UTF8.self)
        decisionDelivery[key] = .sending
        do {
            if let decisionSender { try await decisionSender(text) }
            else if let socket { try await socket.send(.string(text)) }
            incomingRequests.removeValue(forKey: key)
            decisionDelivery.removeValue(forKey: key)
        } catch {
            // A failed send can have reached the peer. Keep the original, but never retry blindly.
            decisionDelivery[key] = .uncertain
            throw error
        }
    }

    public func requests() -> [JSONRPCMessage] { Array(incomingRequests.values) }

    public func clearRequests(sessionID: String) {
        incomingRequests = incomingRequests.filter {
            let params = $0.value.params
            return (params?["sessionId"]?.stringValue ?? params?["_meta"]?["io.phenotype/sessionId"]?.stringValue) != sessionID
        }
    }

    private func requestKey(_ id: JSONValue) -> String {
        (try? JSONEncoder().encode(id).base64EncodedString()) ?? "invalid"
    }

    public func close() {
        readTask?.cancel()
        readTask = nil
        socket?.cancel(with: .normalClosure, reason: nil)
        socket = nil
        for continuation in pending.values {
            continuation.resume(throwing: URLError(.cancelled))
        }
        pending.removeAll()
        for task in deadlines.values { task.cancel() }
        deadlines.removeAll()
        for continuation in listeners.values {
            continuation.finish()
        }
        listeners.removeAll()
        incomingRequests.removeAll()
    }

    private func readMessages() async {
        guard let socket else { return }
        do {
            while !Task.isCancelled {
                let incoming = try await socket.receive()
                let data: Data
                switch incoming {
                case .data(let value): data = value
                case .string(let value): data = Data(value.utf8)
                @unknown default: continue
                }
                let message = try JSONDecoder().decode(JSONRPCMessage.self, from: data)
                if var next = checkpoint, let checkpointStore {
                    let loaded = (message.id?.stringValue).flatMap { loadingSessions[$0] }
                    next.apply(message, loadedSession: loaded)
                    try checkpointStore.save(next)
                    checkpoint = next
                    receivedFrames = next.cursor
                } else {
                    receivedFrames += 1
                }
                if let id = message.id?.stringValue { loadingSessions.removeValue(forKey: id) }
                reconnectAttempts = 0
                if message.method == nil, let id = message.id, let key = id.stringValue, let continuation = pending.removeValue(forKey: key) {
                    deadlines.removeValue(forKey: key)?.cancel()
                    if let failure = message.error {
                        continuation.resume(throwing: failure)
                    } else if let result = message.result {
                        continuation.resume(returning: result)
                    } else {
                        continuation.resume(throwing: URLError(.cannotParseResponse))
                    }
                } else {
                    if message.method != nil, message.id != nil {
                        recordIncomingRequest(message)
                    }
                    for continuation in listeners.values {
                        continuation.yield(message)
                    }
                }
            }
        } catch {
            if !(error is CheckpointError), replayable, socket.closeCode.rawValue != 4009, !Task.isCancelled, reconnectAttempts < 3 {
                socket.cancel(with: .goingAway, reason: nil)
                reconnectAttempts += 1
                do {
                    try await Task.sleep(for: .seconds(reconnectAttempts))
                    guard self.socket != nil else { return }
                    var next = request
                    if let url = next.url, var parts = URLComponents(url: url, resolvingAgainstBaseURL: false) {
                        var query = parts.queryItems ?? []
                        query.removeAll { $0.name == "after" }
                        query.append(URLQueryItem(name: "after", value: String(receivedFrames)))
                        parts.queryItems = query
                        next.url = parts.url
                    }
                    let replacement = URLSession.shared.webSocketTask(with: next)
                    self.socket = replacement
                    replacement.resume()
                    await readMessages()
                    return
                } catch {}
            }
            for continuation in pending.values {
                continuation.resume(throwing: error)
            }
            pending.removeAll()
        for task in deadlines.values { task.cancel() }
        deadlines.removeAll()
            for continuation in listeners.values {
                continuation.finish()
            }
            listeners.removeAll()
            socket.cancel(with: .goingAway, reason: nil)
            self.socket = nil
        }
    }

    private func removeListener(_ id: UUID) {
        listeners.removeValue(forKey: id)
    }

    private func failRequest(_ id: String, error: Error) {
        deadlines.removeValue(forKey: id)?.cancel()
        pending.removeValue(forKey: id)?.resume(throwing: error)
    }
}
