import Foundation
import Testing
@testable import HarnessDeskCore

struct VirtualCodexTests {
    @Test func projectionMatchesPR1AndVisibleIdentity() throws {
        let model = try VirtualCodexModel.bundled()
        #expect(model.fixtures.count == 2)
        #expect(!model.actionsEnabled)
        for fixture in model.fixtures {
            #expect(fixture.title.contains("[Virtual Codex]"))
            #expect(try model.resolve(fixture.manifest.binding).id == fixture.id)
            #expect(fixture.messages.count == 2)
            #expect(throws: VirtualCodexError.self) {
                try model.authorizeMutation(fixture.manifest.binding)
            }
        }
    }

    @Test func everyRoutingFieldMustMatch() throws {
        let model = try VirtualCodexModel.bundled()
        let original = model.fixtures[0].manifest.binding
        let data = try JSONEncoder().encode(original)
        let fields = try #require(JSONSerialization.jsonObject(with: data) as? [String: String])
        for key in fields.keys {
            var changed = fields
            changed[key] = "synthetic-wrong"
            let binding = try JSONDecoder().decode(VirtualCodexBinding.self,
                from: JSONSerialization.data(withJSONObject: changed))
            #expect(throws: VirtualCodexError.self) { try model.resolve(binding) }
        }
    }

    @Test func forgedManifestAndIdentityFailClosed() throws {
        let model = try VirtualCodexModel.bundled()
        let data = try JSONEncoder().encode(model.fixtures)
        let fixtures = try #require(JSONSerialization.jsonObject(with: data) as? [[String: Any]])
        let mutations: [(String, Any)] = [
            ("actionsEnabled", true), ("synthetic", false), ("label", "Codex"),
            ("origin", "codex"), ("hostId", "synthetic-other"),
            ("nativeSessionId", "synthetic-other"), ("paneId", "synthetic-other"),
            ("sessionId", UUID().uuidString), ("harness", "Codex")
        ]
        for (field, value) in mutations {
            var changed = fixtures
            var manifest = try #require(changed[0]["manifest"] as? [String: Any])
            manifest[field] = value
            changed[0]["manifest"] = manifest
            let invalid = try JSONSerialization.data(withJSONObject: changed)
            #expect(throws: VirtualCodexError.self) { try VirtualCodexModel(data: invalid) }
        }
    }

    @Test func duplicateRegistrationAndWrongTranscriptRejected() throws {
        let model = try VirtualCodexModel.bundled()
        let duplicate = try JSONEncoder().encode([model.fixtures[0], model.fixtures[0]])
        #expect(throws: VirtualCodexError.self) { try VirtualCodexModel(data: duplicate) }
        let data = try JSONEncoder().encode(model.fixtures)
        var fixtures = try #require(JSONSerialization.jsonObject(with: data) as? [[String: Any]])
        var rows = try #require(fixtures[0]["rows"] as? [[String: Any]])
        var payload = try #require(rows[0]["payload"] as? [String: Any])
        payload["session_id"] = model.fixtures[1].id
        rows[0]["payload"] = payload
        fixtures[0]["rows"] = rows
        let wrong = try JSONSerialization.data(withJSONObject: fixtures)
        #expect(throws: VirtualCodexError.self) { try VirtualCodexModel(data: wrong) }
    }
}
