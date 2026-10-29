import Testing
@testable import HarnessDeskCore

@Suite struct SessionDiscoveryPresentationTests {
    @Test func supportedEmptyListIsClearlyEmpty() {
        let adapter = HarnessAdapter(id: "forge", name: "Forge", version: "fixture",
                                     sessionListSupported: true, sessions: [])
        let presentation = adapter.discoveryPresentation
        #expect(presentation.state == .empty)
        #expect(presentation.title == "No existing sessions")
        #expect(presentation.detail == "This adapter returned an empty session list.")
    }

    @Test func unsupportedListPreservesAdapterExplanation() {
        let reason = "This agent does not advertise ACP session listing."
        let adapter = HarnessAdapter(id: "other", name: "Other", version: "fixture",
                                     sessionListSupported: false, sessions: [], issue: reason)
        let presentation = adapter.discoveryPresentation
        #expect(presentation.state == .unsupported)
        #expect(presentation.title == "Session listing unavailable")
        #expect(presentation.detail == reason)
    }

    @Test func failedListIsNeitherEmptyNorUnsupported() {
        let reason = "The adapter disconnected while listing sessions."
        let adapter = HarnessAdapter(id: "forge", name: "Forge", version: "fixture",
                                     sessionListSupported: false, sessions: [], issue: reason,
                                     discoveryFailed: true)
        let presentation = adapter.discoveryPresentation
        #expect(presentation.state == .failed)
        #expect(presentation.title == "Could not load sessions")
        #expect(presentation.detail == reason)
    }
}
