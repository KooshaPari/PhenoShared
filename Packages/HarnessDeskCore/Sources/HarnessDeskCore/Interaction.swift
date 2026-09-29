import Foundation

public struct InteractionChoice: Identifiable {
    public let id: String
    public let title: String
}

public struct PendingInteraction: Identifiable {
    public let requestID: JSONValue
    public let method: String
    public let params: JSONValue
    public var id: String { (try? JSONEncoder().encode(requestID).base64EncodedString()) ?? "invalid" }

    public init?(event: JSONRPCMessage, sessionID: String) {
        guard let requestID = event.id, let method = event.method,
              ["session/request_permission", "elicitation/create"].contains(method),
              let params = event.params else { return nil }
        let sourceSession = params["sessionId"]?.stringValue ?? params["_meta"]?["io.phenotype/sessionId"]?.stringValue
        guard sourceSession == sessionID else { return nil }
        self.requestID = requestID
        self.method = method
        self.params = params
    }

    public var expiresAt: Date? {
        let value = params["expiresAt"] ?? params["_meta"]?["io.phenotype/expiresAt"]
        if let text = value?.stringValue {
            let formatter = ISO8601DateFormatter()
            formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            return formatter.date(from: text) ?? ISO8601DateFormatter().date(from: text)
        }
        if case .number(let epoch) = value {
            return Date(timeIntervalSince1970: epoch > 100_000_000_000 ? epoch / 1000 : epoch)
        }
        return nil
    }

    public var title: String {
        params["message"]?.stringValue ?? params["toolCall"]?["title"]?.stringValue ?? "Agent request"
    }

    public var permissions: [InteractionChoice] {
        (params["options"]?.arrayValue ?? []).compactMap {
            guard let id = $0["optionId"]?.stringValue, let name = $0["name"]?.stringValue else { return nil }
            return InteractionChoice(id: id, title: name)
        }
    }
}

public struct FormField: Identifiable {
    public let id: String
    public let title: String
    public let type: String
    public let required: Bool
    public let schema: JSONValue
    public let choices: [InteractionChoice]

    public static func parse(_ schema: JSONValue) -> [FormField]? {
        guard schema["type"] == .string("object"), let fields = schema["properties"]?.objectValue,
              fields.count <= 32 else { return nil }
        let required = Set((schema["required"]?.arrayValue ?? []).compactMap(\.stringValue))
        var result: [FormField] = []
        for name in fields.keys.sorted() {
            let field = fields[name]!
            guard let type = field["type"]?.stringValue,
                  ["string", "integer", "number", "boolean", "array"].contains(type),
                  field["format"] != .string("password"), field["writeOnly"] != .bool(true),
                  !["password", "secret", "token", "apikey", "api_key"].contains(name.lowercased()),
                  field["$ref"] == nil, field["allOf"] == nil else { return nil }
            let raw = field["enum"]?.arrayValue ?? field["oneOf"]?.arrayValue ?? field["items"]?["anyOf"]?.arrayValue ?? []
            var choices: [InteractionChoice] = []
            for item in raw {
                guard let value = item.stringValue ?? item["const"]?.stringValue else { return nil }
                choices.append(InteractionChoice(id: value, title: item["title"]?.stringValue ?? value))
            }
            guard choices.count <= 64, Set(choices.map(\.id)).count == choices.count,
                  type != "array" || !choices.isEmpty else { return nil }
            result.append(FormField(id: name, title: field["title"]?.stringValue ?? name,
                type: type, required: required.contains(name), schema: field, choices: choices))
        }
        return result
    }

    public func value(text: String, toggle: Bool, selected: Set<String>) throws -> JSONValue? {
        if type == "boolean" { return .bool(toggle) }
        if type == "array" {
            let values = choices.filter { selected.contains($0.id) }.map { JSONValue.string($0.id) }
            let minimum = number(schema["minItems"]) ?? (required ? 1 : 0)
            guard Double(values.count) >= minimum,
                  Double(values.count) <= (number(schema["maxItems"]) ?? 64) else { throw invalid }
            return .array(values)
        }
        if text.isEmpty && !required { return nil }
        if !choices.isEmpty && !choices.contains(where: { $0.id == text }) { throw invalid }
        if type == "integer" || type == "number" {
            guard let value = Double(text), value.isFinite,
                  type != "integer" || value.rounded() == value,
                  value >= (number(schema["minimum"]) ?? -.infinity),
                  value <= (number(schema["maximum"]) ?? .infinity) else { throw invalid }
            return .number(value)
        }
        guard Double(text.count) >= (number(schema["minLength"]) ?? (required ? 1 : 0)),
              Double(text.count) <= (number(schema["maxLength"]) ?? 10000) else { throw invalid }
        if let pattern = schema["pattern"]?.stringValue {
            let regex = try NSRegularExpression(pattern: pattern)
            guard regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) != nil else { throw invalid }
        }
        return .string(text)
    }

    private var invalid: BridgeClientError { .invalidResponse("Check the value for \(title).") }
    private func number(_ value: JSONValue?) -> Double? {
        guard case .number(let number) = value else { return nil }
        return number
    }
}
