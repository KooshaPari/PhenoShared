import Foundation

enum SessionDiscoveryState: Equatable {
    case available, empty, unsupported, failed
}

struct SessionDiscoveryPresentation: Equatable {
    let state: SessionDiscoveryState
    let title: String
    let detail: String?
}

extension HarnessAdapter {
    var discoveryPresentation: SessionDiscoveryPresentation {
        if discoveryFailed {
            return SessionDiscoveryPresentation(
                state: .failed, title: "Could not load sessions",
                detail: issue ?? "Refresh to try discovering this adapter again."
            )
        }
        if !sessionListSupported {
            return SessionDiscoveryPresentation(
                state: .unsupported, title: "Session listing unavailable", detail: issue
            )
        }
        if sessions.isEmpty {
            return SessionDiscoveryPresentation(
                state: .empty, title: "No existing sessions",
                detail: "This adapter returned an empty session list."
            )
        }
        return SessionDiscoveryPresentation(state: .available, title: "Sessions", detail: issue)
    }
}
