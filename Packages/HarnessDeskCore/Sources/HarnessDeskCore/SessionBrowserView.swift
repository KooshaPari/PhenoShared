import SwiftUI

public struct SessionBrowserView: View {
    @State private var model = SessionBrowserModel()

    public init() {}

    public var body: some View {
        NavigationSplitView {
            connectionSidebar
                .navigationSplitViewColumnWidth(min: 260, ideal: 310)
        } detail: {
            sessionList
        }
    }

    private var connectionSidebar: some View {
        Form {
            Section("Host connection") {
                TextField("WebSocket URL", text: $model.hostAddress)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .keyboardType(.URL)
                SecureField("Pairing token", text: $model.pairingToken)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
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
                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .font(.callout)
                        .foregroundStyle(.red)
                        .textSelection(.enabled)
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

    private var sessionList: some View {
        Group {
            if !model.isConnected {
                ContentUnavailableView(
                    "No host connected",
                    systemImage: "network.slash",
                    description: Text("Connect to a paired host to browse its agent sessions.")
                )
            } else if model.adapters.allSatisfy({ $0.sessions.isEmpty }) {
                ContentUnavailableView(
                    "No sessions to show",
                    systemImage: "terminal",
                    description: Text(emptyDescription)
                )
            } else {
                List {
                    ForEach(model.adapters) { adapter in
                        Section(adapter.name) {
                            if let issue = adapter.issue {
                                Text(issue)
                                    .font(.callout)
                                    .foregroundStyle(.secondary)
                            }
                            ForEach(adapter.sessions) { session in
                                SessionRow(session: session)
                            }
                        }
                    }
                }
            }
        }
        .navigationTitle(model.isConnected ? (model.hostName ?? "Sessions") : "Sessions")
    }

    private var emptyDescription: String {
        if model.adapters.isEmpty { return "The host reported no available harness adapters." }
        if model.adapters.allSatisfy({ !$0.sessionListSupported }) {
            return "None of the connected agents advertised ACP session listing."
        }
        return "The connected agents returned empty session lists."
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
