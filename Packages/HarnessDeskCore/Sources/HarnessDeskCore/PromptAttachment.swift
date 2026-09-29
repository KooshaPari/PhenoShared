import Foundation
import ImageIO
import UniformTypeIdentifiers

public struct PromptAttachment: Identifiable {
    public let id = UUID()
    public let name: String
    public let bytes: Int
    public let content: JSONValue

    public static func load(_ url: URL, images: Bool, embedded: Bool) throws -> PromptAttachment {
        let granted = url.startAccessingSecurityScopedResource()
        defer { if granted { url.stopAccessingSecurityScopedResource() } }
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        let data = try handle.read(upToCount: 256 * 1024 + 1) ?? Data()
        guard data.count <= 256 * 1024 else {
            throw BridgeClientError.invalidResponse("Attachments are limited to 256 KiB each.")
        }
        let type = (try? url.resourceValues(forKeys: [.contentTypeKey]).contentType)
            ?? UTType(filenameExtension: url.pathExtension) ?? .data
        let mime = type.preferredMIMEType ?? "application/octet-stream"
        let content: JSONValue
        if type.conforms(to: .image), images {
            guard let image = CGImageSourceCreateWithData(data as CFData, nil),
                  let properties = CGImageSourceCopyPropertiesAtIndex(image, 0, nil) as? [CFString: Any],
                  let width = properties[kCGImagePropertyPixelWidth] as? Int,
                  let height = properties[kCGImagePropertyPixelHeight] as? Int,
                  width > 0, height > 0, width <= 8192, height <= 8192 else {
                throw BridgeClientError.invalidResponse("This image is invalid or exceeds 8192 pixels per side.")
            }
            content = .object(["type": .string("image"), "mimeType": .string(mime), "data": .string(data.base64EncodedString())])
        } else if embedded {
            var resource: [String: JSONValue] = ["uri": .string(url.absoluteString), "mimeType": .string(mime)]
            if let text = String(data: data, encoding: .utf8) { resource["text"] = .string(text) }
            else { resource["blob"] = .string(data.base64EncodedString()) }
            content = .object(["type": .string("resource"), "resource": .object(resource)])
        } else { throw BridgeClientError.invalidResponse("The agent does not support this attachment type.") }
        return PromptAttachment(name: url.lastPathComponent, bytes: data.count, content: content)
    }
}
