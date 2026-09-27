# HarnessDesk

Private Apple client for controlling coding harnesses that run on an owned host.

The initial product targets are native SwiftUI apps for iPhone and macOS, with a shared Swift domain layer. The client is paired with a persistent host bridge; closing the app does not end the host's sessions. Windows/Linux clients and Android are deferred. Apple Watch is out of scope.

Current state: protocol contract and acceptance gates are defined in [`docs/CLIENT-CONTRACT.md`](docs/CLIENT-CONTRACT.md). No production capability is claimed until its acceptance evidence is recorded in [`WORKLOG.md`](WORKLOG.md).

The client uses ACP v1 for harness interactions where the agent supports those capabilities. Host-specific terminal, filesystem, preview, pairing, and notification controls use a separately negotiated HarnessDesk host-control protocol. Unsupported capabilities must be omitted or clearly unavailable; the interface must not present nonfunctional controls as coming soon.
