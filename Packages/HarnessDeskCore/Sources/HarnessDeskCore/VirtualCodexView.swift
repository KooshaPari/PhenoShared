import SwiftUI

struct VirtualCodexView: View {
    private let result = Result { try VirtualCodexModel.bundled() }

    var body: some View {
        Group {
            switch result {
            case .success(let model):
                List {
                    Section("Read-only synthetic preview") {
                        Text(model.notice).font(.headline)
                    }
                    ForEach(model.fixtures) { fixture in
                        NavigationLink(fixture.title) {
                            VirtualCodexDetail(model: model, binding: fixture.manifest.binding)
                        }
                        .accessibilityLabel("\(fixture.title), synthetic, read only")
                    }
                }
            case .failure:
                ContentUnavailableView("Virtual fixture unavailable", systemImage: "exclamationmark.triangle",
                                       description: Text("The synthetic identity could not be verified."))
            }
        }
        .navigationTitle("Virtual Codex preview")
    }
}

private struct VirtualCodexDetail: View {
    let model: VirtualCodexModel
    let binding: VirtualCodexBinding

    var body: some View {
        if let fixture = try? model.resolve(binding) {
            List {
                Section("Virtual Codex - synthetic only") {
                    Text(model.notice).font(.headline)
                    LabeledContent("Harness", value: fixture.title)
                    LabeledContent("Synthetic host", value: binding.hostId)
                    LabeledContent("Synthetic session", value: binding.nativeSessionId)
                    LabeledContent("Synthetic pane", value: binding.paneId)
                    LabeledContent("Virtual session ID", value: binding.sessionId)
                }
                Section("Synthetic transcript") {
                    ForEach(Array(fixture.messages.enumerated()), id: \.offset) { _, message in
                        Text(message).textSelection(.enabled)
                    }
                }
                Section("Controls unavailable") {
                    Text("Prompt, cancel, approvals and terminal input require a qualified control route.")
                }
            }
            .navigationTitle(fixture.title)
        } else {
            ContentUnavailableView("Unregistered virtual identity", systemImage: "exclamationmark.triangle")
        }
    }
}
