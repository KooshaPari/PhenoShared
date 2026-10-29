#if os(macOS)
import AppKit
import SwiftTerm
import Testing

@Suite struct TerminalRenderingTests {
    @MainActor
    @Test func cpuTerminalAcceptsANSIAndRendersView() {
        _ = NSApplication.shared
        let view = TerminalView(frame: NSRect(x: 0, y: 0, width: 640, height: 320))
        let window = NSWindow(contentRect: view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = view
        view.feed(text: "\u{1b}[31mHarnessDesk CPU\u{1b}[0m\r\n")
        view.layoutSubtreeIfNeeded()
        window.displayIfNeeded()
        #expect(!view.isUsingMetalRenderer)
        #expect(view.getTerminal().getLine(row: 0)?.translateToString(trimRight: true).contains("HarnessDesk CPU") == true)
        window.orderOut(nil)
    }
}
#endif
