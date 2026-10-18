import Foundation
import Observation
import SwiftUI

public struct RemoteTerminal: Identifiable, Sendable {
    public let id: String
    public let sessionID: String
    public let paneID: String
    public let herdrSession: String
    public var attachAvailable = false
    public var focusAvailable = false

    static func parse(_ row: JSONValue, capabilities: JSONValue?) -> RemoteTerminal? {
        guard let id = row["terminalId"]?.stringValue, let session = row["sessionId"]?.stringValue,
              let pane = row["paneId"]?.stringValue, let herdr = row["herdrSession"]?.stringValue else { return nil }
        return RemoteTerminal(id: id, sessionID: session, paneID: pane, herdrSession: herdr,
                              attachAvailable: capabilities?["terminalAttach"] == .string("1"),
                              focusAvailable: capabilities?["terminalFocus"] == .string("1") && row["focusAvailable"] == .bool(true))
    }
}

public struct TerminalChunk: Identifiable {
    public let id: UInt64
    public let data: Data
}

private struct TerminalWireFrame: Decodable {
    let sequence: UInt64
    let data: String
}

@MainActor
@Observable
public final class RemoteTerminalModel {
    public let terminal: RemoteTerminal
    public private(set) var chunks: [TerminalChunk] = []
    public private(set) var generation = UUID()
    public private(set) var connected = false
    public private(set) var inputEnabled = false
    public private(set) var status: String
    public private(set) var focusStatus = ""
    public private(set) var isFocusing = false
    public var canAttach: Bool { terminal.attachAvailable }
    public var canFocus: Bool { terminal.focusAvailable }
    private let control: JSONRPCClient
    private let origin: URL
    private let token: String
    private var connectionID: String?
    private var socket: URLSessionWebSocketTask?
    private var reader: Task<Void, Never>?
    private var cursor: UInt64 = 0
    private var lastSize = ""

    public init(terminal: RemoteTerminal, control: JSONRPCClient, origin: URL, token: String) {
        self.terminal = terminal
        self.control = control
        self.origin = origin
        self.token = token
        status = terminal.attachAvailable ? "Not attached" : "Terminal attach unavailable: host did not negotiate terminalAttach."
    }

    /// Focus is separate from terminal input and never attaches or takes control of ACP.
    public func focus() async {
        guard canFocus, !isFocusing else { return }
        isFocusing = true
        focusStatus = "Focusing host pane"
        defer { isFocusing = false }
        do {
            let result = try await control.call("terminal/focus", params: .object([
                "terminalId": .string(terminal.id)
            ]), timeout: .seconds(5))
            guard result["focused"] == .bool(true),
                  result["terminalId"] == .string(terminal.id),
                  result["sessionId"] == .string(terminal.sessionID),
                  result["paneId"] == .string(terminal.paneID),
                  result["verifiedPaneId"] == .string(terminal.paneID) else {
                throw BridgeClientError.invalidResponse("Host did not confirm the requested pane identity.")
            }
            focusStatus = "Focused host pane \(terminal.paneID)"
        } catch {
            focusStatus = "Focus not confirmed: \(error.localizedDescription)"
        }
    }

    public func connect(input: Bool = false) async {
        guard canAttach else {
            status = "Terminal attach unavailable: host did not negotiate terminalAttach."
            return
        }
        guard reader == nil else { return }
        status = "Attaching to Herdr pane"
        let key = "HarnessDesk.terminal.\(origin.absoluteString).\(terminal.id).\(input)"
        let id = UserDefaults.standard.string(forKey: key) ?? UUID().uuidString
        do {
            let result = try await control.call("terminal/attach", params: .object([
                "terminalId": .string(terminal.id), "connectionId": .string(id), "input": .bool(input)
            ]))
            guard result["sessionId"] == .string(terminal.sessionID), result["paneId"] == .string(terminal.paneID),
                  let text = result["endpoint"]?.stringValue,
                  let url = URL(string: text, relativeTo: origin)?.absoluteURL,
                  url.host == origin.host, url.port == origin.port, url.scheme == origin.scheme else {
                throw BridgeClientError.invalidResponse("Terminal identity or endpoint mismatch.")
            }
            UserDefaults.standard.set(id, forKey: key)
            connectionID = id
            inputEnabled = result["input"] == .bool(true)
            cursor = 0
            chunks = []
            generation = UUID()
            reader = Task { [weak self] in await self?.read(url) }
        } catch { status = error.localizedDescription }
    }

    private func read(_ endpoint: URL) async {
        var attempts = 0
        while !Task.isCancelled {
            do {
                var parts = URLComponents(url: endpoint, resolvingAgainstBaseURL: false)!
                parts.queryItems = [URLQueryItem(name: "after", value: String(cursor))]
                var request = URLRequest(url: parts.url!)
                request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
                let socket = URLSession.shared.webSocketTask(with: request)
                socket.maximumMessageSize = 1024 * 1024
                self.socket = socket
                socket.resume()
                while !Task.isCancelled {
                    let frame = try await socket.receive()
                    let data: Data
                    switch frame {
                    case .data(let bytes): data = bytes
                    case .string(let text): data = Data(text.utf8)
                    @unknown default: continue
                    }
                    let value = try JSONDecoder().decode(TerminalWireFrame.self, from: data)
                    guard value.sequence == cursor + 1, let bytes = Data(base64Encoded: value.data) else {
                        throw BridgeClientError.invalidResponse("Terminal replay gap; reconnect the terminal.")
                    }
                    cursor = value.sequence
                    chunks.append(TerminalChunk(id: cursor, data: bytes))
                    if chunks.count > 2048 { chunks.removeFirst(chunks.count - 2048) }
                    connected = true
                    attempts = 0
                    status = inputEnabled ? "Terminal input enabled" : "Viewing Herdr terminal"
                }
            } catch {
                let code = socket?.closeCode.rawValue
                socket?.cancel(with: .goingAway, reason: nil)
                connected = false
                if Task.isCancelled { break }
                attempts += 1
                if attempts > 3 || code == 4009 || error is BridgeClientError {
                    status = "Terminal disconnected: \(error.localizedDescription)"
                    break
                }
                status = "Reconnecting terminal"
                try? await Task.sleep(for: .seconds(attempts))
            }
        }
    }

    public func send(_ data: Data) async {
        guard connected, inputEnabled, let connectionID else { return }
        do {
            for start in stride(from: 0, to: data.count, by: 4096) {
                let part = data.subdata(in: start..<min(start + 4096, data.count))
                _ = try await control.call("terminal/input", params: .object([
                    "connectionId": .string(connectionID), "data": .string(part.base64EncodedString())
                ]))
            }
        } catch { status = "Terminal input outcome is uncertain: \(error.localizedDescription)" }
    }

    public func resize(cols: Int, rows: Int) async {
        guard connected, let connectionID, cols >= 2, rows >= 2, "\(cols):\(rows)" != lastSize else { return }
        do {
            _ = try await control.call("terminal/resize", params: .object([
                "connectionId": .string(connectionID), "cols": .number(Double(cols)), "rows": .number(Double(rows))
            ]))
            lastSize = "\(cols):\(rows)"
        } catch { status = error.localizedDescription }
    }

    public func disconnect() async {
        reader?.cancel()
        reader = nil
        socket?.cancel(with: .normalClosure, reason: nil)
        socket = nil
        connected = false
        if let connectionID {
            _ = try? await control.call("terminal/detach", params: .object(["connectionId": .string(connectionID)]), timeout: .seconds(2))
        }
        connectionID = nil
        lastSize = ""
    }

    public func reconnect() async {
        await disconnect()
        await connect()
    }

    public func enableInput() async {
        guard canAttach else { return }
        await disconnect()
        await connect(input: true)
    }
}

public struct RemoteTerminalView: View {
    @State var model: RemoteTerminalModel
    @State private var keyboard = false

    public var body: some View {
        VStack(alignment: .leading) {
            Text("\(model.terminal.herdrSession) / \(model.terminal.paneID)").font(.caption)
            Text(model.status).font(.caption).foregroundStyle(.secondary)
            if model.canFocus {
                Button(model.isFocusing ? "Focusing host pane..." : "Focus host pane") {
                    Task { await model.focus() }
                }.disabled(model.isFocusing)
                if !model.focusStatus.isEmpty {
                    Text(model.focusStatus).font(.caption).foregroundStyle(.secondary)
                }
            }
            if model.canAttach {
                TerminalSurface(chunks: model.chunks, activate: keyboard, input: { bytes in Task { await model.send(Data(bytes)) } }, resize: { cols, rows in Task { await model.resize(cols: cols, rows: rows) } })
                    .id(model.generation)
                    .frame(minHeight: 320)
                if !model.connected { Button("Reconnect terminal") { Task { await model.reconnect() } } }
                if model.inputEnabled {
                    HStack {
                        Button("Keyboard") { keyboard.toggle() }
                        Button("Esc") { send("\u{1b}") }
                        Button("Tab") { send("\t") }
                        Button("Ctrl-C") { send("\u{3}") }
                        Button("Return") { send("\r") }
                    }.disabled(!model.connected)
                } else {
                    Button("Enable terminal input") { Task { await model.enableInput() } }.disabled(!model.connected)
                }
            } else {
                ContentUnavailableView(
                    "Terminal attach unavailable",
                    systemImage: "terminal",
                    description: Text(model.canFocus
                        ? "The host did not negotiate terminal attach. Pane focus is available separately."
                        : "The host did not negotiate terminal attach or pane focus.")
                )
            }
        }
        .padding()
        .navigationTitle(model.terminal.id)
        .task {
            if model.canAttach { await model.connect() }
        }
        .onDisappear { Task { await model.disconnect() } }
    }

    private func send(_ text: String) { Task { await model.send(Data(text.utf8)) } }
}
