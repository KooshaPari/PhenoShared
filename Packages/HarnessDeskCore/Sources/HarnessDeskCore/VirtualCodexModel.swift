import Foundation
import CryptoKit

struct VirtualCodexBinding: Codable, Hashable {
    let hostId: String
    let harness: String
    let nativeSessionId: String
    let paneId: String
    let sessionId: String
}

struct VirtualCodexFixture: Codable, Identifiable {
    struct Manifest: Codable {
        let hostId: String
        let harness: String
        let nativeSessionId: String
        let paneId: String
        let sessionId: String
        let label: String
        let origin: String
        let synthetic: Bool
        let actionsEnabled: Bool
        let parserSource: String

        var binding: VirtualCodexBinding {
            .init(hostId: hostId, harness: harness, nativeSessionId: nativeSessionId,
                  paneId: paneId, sessionId: sessionId)
        }
    }
    let manifest: Manifest
    let rows: [JSONValue]
    var id: String { manifest.sessionId }
    var title: String { "\(manifest.harness) [Virtual Codex]" }
    var messages: [String] {
        rows.dropFirst().compactMap { $0["payload"]?["content"]?.arrayValue?.first?["text"]?.stringValue }
    }
}

struct VirtualCodexModel {
    private(set) var fixtures: [VirtualCodexFixture] = []
    let actionsEnabled = false
    let notice = "Synthetic preview only. No live session, Codex connection or controls."

    static func bundled() throws -> Self {
        guard let url = Bundle.module.url(forResource: "virtual-codex", withExtension: "json") else {
            throw VirtualCodexError.invalidFixture
        }
        return try Self(data: Data(contentsOf: url))
    }

    init(data: Data) throws {
        let decoded = try JSONDecoder().decode([VirtualCodexFixture].self, from: data)
        guard !decoded.isEmpty, decoded.count <= 16 else { throw VirtualCodexError.invalidFixture }
        for fixture in decoded {
            try Self.validate(fixture)
            guard !fixtures.contains(where: {
                $0.id == fixture.id || ($0.manifest.hostId == fixture.manifest.hostId &&
                                      $0.manifest.paneId == fixture.manifest.paneId)
            }) else { throw VirtualCodexError.invalidFixture }
            fixtures.append(fixture)
        }
    }

    func resolve(_ binding: VirtualCodexBinding) throws -> VirtualCodexFixture {
        guard let fixture = fixtures.first(where: { $0.manifest.binding == binding }) else {
            throw VirtualCodexError.invalidFixture
        }
        return fixture
    }

    func authorizeMutation(_ binding: VirtualCodexBinding) throws {
        _ = try resolve(binding)
        throw VirtualCodexError.mutationsDisabled
    }

    private static func validate(_ fixture: VirtualCodexFixture) throws {
        let m = fixture.manifest
        guard ["Jcode", "Forge"].contains(m.harness), m.synthetic, !m.actionsEnabled,
              m.origin == "harnessdesk-synthetic-fixture", m.parserSource == "codex",
              m.label == "\(m.harness) [virtual Codex]",
              [m.hostId, m.nativeSessionId, m.paneId].allSatisfy({
                  $0.hasPrefix("synthetic-") && $0.utf8.count > 10 && $0.utf8.count < 256 &&
                  $0.unicodeScalars.allSatisfy { $0.value >= 32 && $0.value < 127 }
              }), fixture.rows.count == 3 else { throw VirtualCodexError.invalidFixture }
        let namespace = UUID(uuidString: "f7ac5079-dad5-486c-8379-d6eac1b89385")!
        let session = uuid5(namespace, "\(m.harness):\(m.nativeSessionId)")
        let pair = try JSONSerialization.data(withJSONObject: [m.hostId, m.paneId],
                                              options: [.withoutEscapingSlashes])
        let expected = uuid5(session, String(decoding: pair, as: UTF8.self)).uuidString.lowercased()
        guard m.sessionId == expected,
              fixture.rows[0]["type"]?.stringValue == "session_meta",
              fixture.rows[0]["payload"]?["id"]?.stringValue == expected,
              fixture.rows[0]["payload"]?["session_id"]?.stringValue == expected,
              fixture.rows[0]["payload"]?["originator"]?.stringValue == "harnessdesk_virtual_fixture"
        else { throw VirtualCodexError.invalidFixture }
        for (row, role) in zip(fixture.rows.dropFirst(), ["user", "assistant"]) {
            guard row["type"]?.stringValue == "response_item",
                  row["payload"]?["role"]?.stringValue == role,
                  let text = row["payload"]?["content"]?.arrayValue?.first?["text"]?.stringValue,
                  text.utf8.count < 4096 else { throw VirtualCodexError.invalidFixture }
        }
    }

    private static func uuid5(_ namespace: UUID, _ name: String) -> UUID {
        var raw = namespace.uuid
        var bytes = withUnsafeBytes(of: &raw) { Array($0) }
        bytes.append(contentsOf: name.utf8)
        var hash = Array(Insecure.SHA1.hash(data: Data(bytes)).prefix(16))
        hash[6] = (hash[6] & 0x0f) | 0x50
        hash[8] = (hash[8] & 0x3f) | 0x80
        return UUID(uuid: (hash[0], hash[1], hash[2], hash[3], hash[4], hash[5], hash[6], hash[7],
                           hash[8], hash[9], hash[10], hash[11], hash[12], hash[13], hash[14], hash[15]))
    }
}

enum VirtualCodexError: Error { case invalidFixture, mutationsDisabled }
