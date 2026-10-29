import SwiftUI

public struct InteractionView: View {
    public let request: PendingInteraction
    public var answersEnabled = true
    public var allowsLocalDismiss = false
    public let dismiss: () -> Void
    public let respond: (JSONValue) -> Void
    @State private var text: [String: String] = [:]
    @State private var flags: [String: Bool] = [:]
    @State private var selections: [String: Set<String>] = [:]
    @State private var error: String?

    public var body: some View {
        TimelineView(.periodic(from: .now, by: 1)) { timeline in
            if let expires = request.expiresAt, expires <= timeline.date {
                GroupBox("Request expired") { Button("Dismiss") { dismiss() } }
            } else {
                VStack(alignment: .leading) {
                    content.disabled(!answersEnabled)
                    if allowsLocalDismiss {
                        Button("Dismiss locally") { dismiss() }
                    }
                }
            }
        }
    }

    private var content: some View {
        GroupBox(request.title) {
            VStack(alignment: .leading, spacing: 12) {
                if request.method == "session/request_permission" {
                    if let arguments = request.params["toolCall"]?["rawInput"],
                       let data = try? JSONEncoder().encode(arguments),
                       let value = String(data: data, encoding: .utf8) {
                        Text(value).font(.caption.monospaced()).textSelection(.enabled)
                    }
                    ForEach(request.permissions) { option in
                        Button(option.title) {
                            respond(.object(["outcome": .object(["outcome": .string("selected"), "optionId": .string(option.id)])]))
                        }
                    }
                    Button("Cancel request") {
                        respond(.object(["outcome": .object(["outcome": .string("cancelled")])]))
                    }
                } else {
                    if let schema = request.params["requestedSchema"], let fields = FormField.parse(schema) {
                        ForEach(fields) { field in fieldView(field) }
                        if let error { Text(error).foregroundStyle(.red) }
                        Button("Submit answer") { submit(fields) }
                    } else {
                        Text("This form contains unsupported or sensitive fields. Answer it on the host.")
                    }
                    HStack {
                        Button("Decline") { respond(.object(["action": .string("decline")])) }
                        Button("Cancel request") { respond(.object(["action": .string("cancel")])) }
                    }
                }
            }
        }
        .id(request.id)
    }

    @ViewBuilder
    private func fieldView(_ field: FormField) -> some View {
        if field.type == "boolean" {
            Toggle(field.title, isOn: Binding(get: { flags[field.id] ?? false }, set: { flags[field.id] = $0 }))
        } else if field.type == "array" {
            VStack(alignment: .leading) {
                Text(field.title)
                ForEach(field.choices) { choice in
                    Toggle(choice.title, isOn: Binding(get: { selections[field.id, default: []].contains(choice.id) }, set: { enabled in
                        if enabled { selections[field.id, default: []].insert(choice.id) }
                        else { selections[field.id, default: []].remove(choice.id) }
                    }))
                }
            }
        } else if !field.choices.isEmpty {
            Picker(field.title, selection: Binding(get: { text[field.id] ?? "" }, set: { text[field.id] = $0 })) {
                Text("Choose an answer").tag("")
                ForEach(field.choices) { Text($0.title).tag($0.id) }
            }
        } else {
            TextField(field.title, text: Binding(get: { text[field.id] ?? "" }, set: { text[field.id] = $0 }))
        }
    }

    private func submit(_ fields: [FormField]) {
        do {
            var content: [String: JSONValue] = [:]
            for field in fields {
                content[field.id] = try field.value(text: text[field.id] ?? "", toggle: flags[field.id] ?? false,
                    selected: selections[field.id] ?? [])
            }
            respond(.object(["action": .string("accept"), "content": .object(content)]))
        } catch { self.error = error.localizedDescription }
    }
}
