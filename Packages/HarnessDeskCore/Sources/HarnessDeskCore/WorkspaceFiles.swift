import Foundation
import Observation
import SwiftUI

public struct WorkspaceEntry: Identifiable {
    public let name: String
    public let directory: Bool
    public var id: String { name }
}

@MainActor
@Observable
public final class WorkspaceFilesModel {
    public let workspace: String
    public let path: String
    public let channel: JSONRPCClient
    public let capabilities: Set<String>
    public private(set) var entries: [WorkspaceEntry] = []
    public var error: String?
    public var content = "" { didSet { saved = false } }
    public private(set) var revision: String?
    public private(set) var diff: String?
    public private(set) var loading = false
    public private(set) var saved = false

    public init(workspace: String, path: String = "", channel: JSONRPCClient, capabilities: Set<String>) {
        self.capabilities = capabilities
        self.workspace = workspace
        self.path = path
        self.channel = channel
    }

    private var params: [String: JSONValue] { ["workspaceId": .string(workspace), "path": .string(path)] }

    public func list() async {
        loading = true
        defer { loading = false }
        do {
            let result = try await channel.call("files/list", params: .object(params))
            entries = (result["entries"]?.arrayValue ?? []).compactMap {
                guard let name = $0["name"]?.stringValue else { return nil }
                return WorkspaceEntry(name: name, directory: $0["kind"] == .string("directory"))
            }
        } catch { self.error = error.localizedDescription }
    }

    public func read() async {
        loading = true
        defer { loading = false }
        do {
            let result = try await channel.call("files/read", params: .object(params))
            guard let text = result["content"]?.stringValue, let hash = result["revision"]?.stringValue else {
                throw BridgeClientError.invalidResponse("File response omitted content or revision.")
            }
            content = text
            revision = hash
            error = nil
        } catch { self.error = error.localizedDescription }
    }

    public func save() async {
        guard let revision, !loading else { return }
        loading = true
        defer { loading = false }
        do {
            let submitted = content
            var request = params
            request["content"] = .string(submitted)
            request["expectedRevision"] = .string(revision)
            let result = try await channel.call("files/write", params: .object(request))
            self.revision = result["revision"]?.stringValue
            saved = content == submitted
            error = nil
        } catch { self.error = "Save failed; reload if the file changed. \(error.localizedDescription)" }
    }

    public func loadDiff() async {
        do {
            let result = try await channel.call("files/diff", params: .object(params))
            diff = result["content"]?.stringValue
        } catch { self.error = error.localizedDescription }
    }
}

public struct WorkspaceFilesView: View {
    @State var model: WorkspaceFilesModel

    public var body: some View {
        List {
            if model.loading { ProgressView() }
            if let error = model.error { Text(error).foregroundStyle(.red) }
            ForEach(model.entries) { entry in
                let path = [model.path, entry.name].filter { !$0.isEmpty }.joined(separator: "/")
                NavigationLink {
                    let child = WorkspaceFilesModel(workspace: model.workspace, path: path, channel: model.channel, capabilities: model.capabilities)
                    if entry.directory { WorkspaceFilesView(model: child) }
                    else { WorkspaceFileView(model: child) }
                } label: {
                    Label(entry.name, systemImage: entry.directory ? "folder" : "doc.text")
                }
            }
        }
        .navigationTitle(model.path.isEmpty ? model.workspace : model.path)
        .task { await model.list() }
        .refreshable { await model.list() }
    }
}

private struct WorkspaceFileView: View {
    @State var model: WorkspaceFilesModel
    @State private var preview = false

    var body: some View {
        VStack(alignment: .leading) {
            if let error = model.error { Text(error).foregroundStyle(.red) }
            if model.loading { ProgressView() }
            HStack {
                Toggle("Preview", isOn: $preview).toggleStyle(.button)
                if model.capabilities.contains("filesWrite") {
                    Button("Save") { Task { await model.save() } }.disabled(model.loading || model.revision == nil)
                }
                Button("Reload") { Task { await model.read() } }
                if model.capabilities.contains("filesDiff") {
                    Button("Diff against HEAD") { Task { await model.loadDiff() } }
                }
                if model.saved { Text("Saved").foregroundStyle(.secondary) }
            }
            if preview {
                ScrollView { Text(model.content).font(.body.monospaced()).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading) }
            } else {
                TextEditor(text: $model.content).font(.body.monospaced()).disabled(model.revision == nil)
            }
            if let diff = model.diff {
                GroupBox("Tracked changes against HEAD") {
                    ScrollView { Text(diff.isEmpty ? "No tracked changes." : diff).font(.caption.monospaced()).textSelection(.enabled) }
                        .frame(maxHeight: 240)
                }
            }
        }
        .padding()
        .navigationTitle(model.path)
        .task { await model.read() }
    }
}
