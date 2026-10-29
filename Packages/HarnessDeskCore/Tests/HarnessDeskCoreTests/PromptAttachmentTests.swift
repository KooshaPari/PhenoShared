import CoreGraphics
import Foundation
import ImageIO
import Testing
import UniformTypeIdentifiers
@testable import HarnessDeskCore

@Suite struct PromptAttachmentTests {
    @Test func embedsSelectedTextAndBinary() throws {
        let root = try directory()
        defer { try? FileManager.default.removeItem(at: root) }
        let text = root.appendingPathComponent("note.txt")
        try Data("Selected text".utf8).write(to: text)
        let loaded = try PromptAttachment.load(text, images: false, embedded: true)
        #expect(loaded.content["type"] == .string("resource"))
        #expect(loaded.content["resource"]?["text"] == .string("Selected text"))
        #expect(loaded.content["resource"]?["uri"] == .string(text.absoluteString))
        let binary = root.appendingPathComponent("sample.bin")
        let bytes = Data([0xff, 0, 0xfd])
        try bytes.write(to: binary)
        let data = try PromptAttachment.load(binary, images: false, embedded: true)
        #expect(data.bytes == bytes.count)
        #expect(data.content["resource"]?["blob"] == .string(bytes.base64EncodedString()))
    }

    @Test func boundsFileBytesBeforeEmbedding() throws {
        let root = try directory()
        defer { try? FileManager.default.removeItem(at: root) }
        let file = root.appendingPathComponent("bounded.txt")
        try Data(repeating: 65, count: 256 * 1024).write(to: file)
        #expect(try PromptAttachment.load(file, images: false, embedded: true).bytes == 256 * 1024)
        try Data(repeating: 65, count: 256 * 1024 + 1).write(to: file)
        #expect(throws: (any Error).self) { try PromptAttachment.load(file, images: false, embedded: true) }
    }

    @Test func rejectsUnsupportedContentAndInvalidImages() throws {
        let root = try directory()
        defer { try? FileManager.default.removeItem(at: root) }
        let file = root.appendingPathComponent("invalid.png")
        try Data("not an image".utf8).write(to: file)
        #expect(throws: (any Error).self) { try PromptAttachment.load(file, images: true, embedded: false) }
        #expect(throws: (any Error).self) { try PromptAttachment.load(file, images: false, embedded: false) }
    }

    @Test func validatesImageDimensionBoundary() throws {
        let root = try directory()
        defer { try? FileManager.default.removeItem(at: root) }
        let accepted = root.appendingPathComponent("accepted.png")
        let rejected = root.appendingPathComponent("rejected.png")
        try writeSyntheticImage(width: 8192, to: accepted)
        try writeSyntheticImage(width: 8193, to: rejected)
        #expect(try PromptAttachment.load(accepted, images: true, embedded: false).content["type"] == .string("image"))
        #expect(throws: (any Error).self) { try PromptAttachment.load(rejected, images: true, embedded: false) }
    }

    @MainActor
    @Test func rejectsTooManySelectionsBeforeReadingFiles() throws {
        let session = HarnessSession(harnessId: "synthetic", harnessName: "Synthetic", sessionId: "test", cwd: "/", title: nil, updatedAt: nil)
        let channel = JSONRPCClient(url: URL(string: "ws://127.0.0.1:1")!, bearerToken: nil)
        let model = SessionTranscriptModel(session: session, channel: channel, embeddedAttachments: true)
        model.attach((0..<3).map { URL(fileURLWithPath: "/nonexistent-attachment-\($0)") })
        #expect(model.attachments.isEmpty)
        #expect(model.error == "Attach up to two files per prompt.")
    }

    private func directory() throws -> URL {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("HarnessDesk-attachment-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: false)
        return root
    }

    private func writeSyntheticImage(width: Int, to url: URL) throws {
        let context = try #require(CGContext(data: nil, width: width, height: 1, bitsPerComponent: 8,
            bytesPerRow: width * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
        let image = try #require(context.makeImage())
        let destination = try #require(CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil))
        CGImageDestinationAddImage(destination, image, nil)
        try #require(CGImageDestinationFinalize(destination))
    }
}
