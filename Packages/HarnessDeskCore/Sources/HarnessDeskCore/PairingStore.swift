import Foundation
import Security

public enum PairingStore {
    private static let service = "dev.kooshapari.harnessdesk.pairing"

    public static func token(for host: String) throws -> String? {
        var query = attributes(host)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = result as? Data,
              let token = String(data: data, encoding: .utf8) else {
            throw PairingError(status: status)
        }
        return token
    }

    public static func save(token: String, for host: String) throws {
        let query = attributes(host)
        let data = Data(token.utf8)
        let status = SecItemUpdate(query as CFDictionary,
            [kSecValueData as String: data] as CFDictionary)
        if status == errSecItemNotFound {
            var item = query
            item[kSecValueData as String] = data
            item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            let added = SecItemAdd(item as CFDictionary, nil)
            guard added == errSecSuccess else { throw PairingError(status: added) }
        } else if status != errSecSuccess { throw PairingError(status: status) }
    }

    public static func forget(host: String) throws {
        let status = SecItemDelete(attributes(host) as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw PairingError(status: status)
        }
    }

    private static func attributes(_ host: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: service,
         kSecAttrAccount as String: host]
    }
}

public struct PairingError: LocalizedError {
    let status: OSStatus
    public var errorDescription: String? {
        "Keychain: \(SecCopyErrorMessageString(status, nil) as String? ?? String(status))"
    }
}
