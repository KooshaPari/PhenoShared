import SwiftUI

public struct SessionBrowserView: View {
    @State private var model = SessionBrowserModel()
    @State private var notifications = NotificationManager.shared

    public init() {}

    public var body: some View {
        NavigationSplitView {
            connectionSidebar
                .navigationSplitViewColumnWidth(min: 260, ideal: 310)
        } detail: {
            NavigationStack {
                sessionList.navigationDestination(item: $model.selectedSession) { session in
                    if let transcript = model.transcript(for: session) { SessionTranscriptView(model: transcript) }
                }
            }
        }
        .onChange(of: notifications.route) { _, route in
            if let route {
                Task {
                    await model.open(route)
                    if notifications.route == route { notifications.route = nil }
                }
            }
        }
        .task {
            if !model.hostAddress.isEmpty && !model.pairingToken.isEmpty { await model.connect() }
            if let route = notifications.route {
                await model.open(route)
                if notifications.route == route { notifications.route = nil }
            }
        }
    }

    private var connectionSidebar: some View {
        Form {
            Section("Synthetic preview") {
                NavigationLink("Virtual Codex - read only") { VirtualCodexView() }
            }
            Section("Host connection") {
                hostAddressField
                pairingTokenField
                LabeledContent("Device ID", value: model.deviceId).textSelection(.enabled)
                Button {
                    Task { await model.connect() }
                } label: {
                    if model.isConnecting {
                        ProgressView().controlSize(.small)
                    } else {
                        Text(model.isConnected ? "Refresh" : "Connect")
                    }
                }
                .disabled(model.isConnecting || model.hostAddress.isEmpty)
                if model.isConnected {
                    Label(model.hostName ?? "Connected", systemImage: "checkmark.circle.fill")
                        .foregroundStyle(.green)
                    Button("Disconnect", role: .destructive) {
                        model.disconnect()
                    }
                }
                Button("Forget stored pairing", role: .destructive) { model.forgetHost() }
                    .disabled(model.hostAddress.isEmpty || model.isConnecting)
                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .font(.callout)
                        .foregroundStyle(.red)
                        .textSelection(.enabled)
                }
            }

            if model.isConnected && model.notificationsSupported {
                Section("Notifications") {
                    Button("Register this device") { Task { await model.enableNotifications() } }
                    Button("Revoke registration") { Task { await model.disableNotifications() } }
                    if !notifications.status.isEmpty { Text(notifications.status).font(.caption) }
                }
            }
            if model.isConnected && !model.terminals.isEmpty {
                Section("Herdr terminals") {
                    ForEach(model.terminals) { terminal in
                        if let detail = model.terminal(terminal) {
                            NavigationLink(terminal.id) { RemoteTerminalView(model: detail) }
                        }
                    }
                }
            }
            if model.isConnected && !model.workspaces.isEmpty {
                Section("Workspace files") {
                    ForEach(model.workspaces, id: \.self) { workspace in
                        if let files = model.files(in: workspace) {
                            NavigationLink(workspace) { WorkspaceFilesView(model: files) }
                        }
                    }
                }
            }
            if !model.adapters.isEmpty {
                Section("Harnesses") {
                    ForEach(model.adapters) { adapter in
                        LabeledContent(adapter.name, value: adapter.version)
                    }
                }
            }
        }
        .formStyle(.grouped)
        .navigationTitle("HarnessDesk")
    }

    @ViewBuilder
    private var hostAddressField: some View {
        #if os(iOS)
        TextField("WebSocket URL", text: $model.hostAddress)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .keyboardType(.URL)
        #else
        TextField("WebSocket URL", text: $model.hostAddress)
            .autocorrectionDisabled()
        #endif
    }

    @ViewBuilder
    private var pairingTokenField: some View {
        #if os(iOS)
        SecureField("Pairing token", text: $model.pairingToken)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
        #else
        SecureField("Pairing token", text: $model.pairingToken)
            .autocorrectionDisabled()
        #endif
    }

    private var sessionList: some View {
        Group {
            if !model.isConnected {
                ContentUnavailableView(
                    "No host connected",
                    systemImage: "network.slash",
                    description: Text("Connect to a paired host to browse its agent sessions.")
                )
            } else if model.adapters.isEmpty {
                ContentUnavailableView(
                    "No harness adapters",
                    systemImage: "terminal",
                    description: Text("The host reported no available harness adapters.")
                )
            } else {
                List {
                    ForEach(model.adapters) { adapter in
                        Section(adapter.name) {
                            discoveryStatus(for: adapter)
                            ForEach(adapter.sessions) { session in
                                if let transcript = model.transcript(for: session) {
                                    NavigationLink {
                                        SessionTranscriptView(model: transcript)
                                    } label: { SessionRow(session: session) }
                                } else {
                                    SessionRow(session: session)
                                }
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle(model.isConnected ? (model.hostName ?? "Sessions") : "Sessions")
    }

    @ViewBuilder
    private func discoveryStatus(for adapter: HarnessAdapter) -> some View {
        let presentation = adapter.discoveryPresentation
        if presentation.state != .available || presentation.detail != nil {
            VStack(alignment: .leading, spacing: 4) {
                if presentation.state != .available {
                    Text(presentation.title).font(.callout)
                }
                if let detail = presentation.detail {
                    Text(detail).font(.caption).textSelection(.enabled)
                }
            }
            .foregroundStyle(adapter.discoveryFailed ? Color.red : Color.secondary)
            .accessibilityElement(children: .combine)
        }
    }

}

private struct SessionRow: View {
    let session: HarnessSession

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(session.title ?? session.sessionId)
                .font(.headline)
                .lineLimit(1)
            Text(session.cwd)
                .font(.caption)
                .foregroundStyle(.secondary)
                .lineLimit(1)
                .textSelection(.enabled)
            if let updatedAt = session.updatedAt {
                Text(updatedAt)
                    .font(.caption2)
                    .foregroundStyle(.tertiary)
            }
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
    }
}
