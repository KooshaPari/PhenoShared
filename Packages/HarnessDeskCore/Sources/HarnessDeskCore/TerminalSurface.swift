import SwiftUI
import SwiftTerm
#if os(macOS)
import AppKit
#else
import UIKit
#endif

public struct TerminalSurface {
    let chunks: [TerminalChunk]
    let activate: Bool
    let input: ([UInt8]) -> Void
    let resize: (Int, Int) -> Void

    public func makeCoordinator() -> Coordinator { Coordinator(input: input, resize: resize) }

    public final class Coordinator: NSObject, TerminalViewDelegate {
        var sequence: UInt64 = 0
        let input: ([UInt8]) -> Void
        let resize: (Int, Int) -> Void
        init(input: @escaping ([UInt8]) -> Void, resize: @escaping (Int, Int) -> Void) {
            self.input = input
            self.resize = resize
        }
        public func sizeChanged(source: TerminalView, newCols: Int, newRows: Int) { resize(newCols, newRows) }
        public func send(source: TerminalView, data: ArraySlice<UInt8>) { input(Array(data)) }
        public func setTerminalTitle(source: TerminalView, title: String) {}
        public func hostCurrentDirectoryUpdate(source: TerminalView, directory: String?) {}
        public func scrolled(source: TerminalView, position: Double) {}
        public func bell(source: TerminalView) {}
        public func clipboardCopy(source: TerminalView, content: Data) {}
        public func clipboardRead(source: TerminalView) -> Data? { nil }
        public func iTermContent(source: TerminalView, content: ArraySlice<UInt8>) {}
        public func rangeChanged(source: TerminalView, startY: Int, endY: Int) {}
        public func requestOpenLink(source: TerminalView, link: String, params: [String: String]) {
            guard let url = URL(string: link), ["https", "http"].contains(url.scheme?.lowercased() ?? "") else { return }
            #if os(macOS)
            NSWorkspace.shared.open(url)
            #else
            UIApplication.shared.open(url)
            #endif
        }
        func update(_ view: TerminalView, chunks: [TerminalChunk]) {
            for chunk in chunks where chunk.id > sequence {
                view.feed(byteArray: Array(chunk.data)[...])
                sequence = chunk.id
            }
            resize(view.getTerminal().cols, view.getTerminal().rows)
        }
    }
}

#if os(macOS)
extension TerminalSurface: NSViewRepresentable {
    public func makeNSView(context: Context) -> TerminalView {
        let view = TerminalView(frame: .zero)
        view.terminalDelegate = context.coordinator
        return view
    }
    public func updateNSView(_ view: TerminalView, context: Context) {
        context.coordinator.update(view, chunks: chunks)
        if activate { view.window?.makeFirstResponder(view) }
    }
}
#else
extension TerminalSurface: UIViewRepresentable {
    public func makeUIView(context: Context) -> TerminalView {
        let view = TerminalView(frame: .zero)
        view.terminalDelegate = context.coordinator
        return view
    }
    public func updateUIView(_ view: TerminalView, context: Context) {
        context.coordinator.update(view, chunks: chunks)
        if activate { view.becomeFirstResponder() }
    }
}
#endif
