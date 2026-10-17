# Native terminal focus outcome

Baseline: `feat/terminal-focus-wake-20261017` at
`9b25cc1c7757c458ddd1f91fd480991d325491d7`. The primary checkout's untracked
audit/session documents were preserved; work uses an isolated worktree.

The baseline already defines `terminal/focus`, authorization by configured
terminal/workspace, pane/session/cwd verification, and a final focused-pane
layout check. `bridge/docs/TERMINAL_FOCUS_VERDICT_20261017.md` identifies
`herdr --session <s> agent focus <pane>` as the absolute focus operation.
`docs/CLIENT-CONTRACT.md` sections 3-5 require distinct pane/session identities,
explicit negotiated controls, and device/workspace authorization.

Gaps at this exact source: no native UI/model invokes focus; capability and
health derive from host-wide configuration rather than device-specific live
bindings; the focus helper uses unbounded `Command.output()`.

The change adds read-only identity readiness probes for authorized terminals.
The probes share one three-second budget per initialize/health call, and each
terminal reports `focusAvailable`. Global terminal capabilities require at
least one matching live binding for this device. Readiness is a snapshot, not a
promise of later focus success or a claim that a mere executable/config exists.
A revoked device receives no readiness response. Focus revalidates before acting.

The native terminal detail offers `Focus host pane` only when both the host
capability and that terminal's readiness were advertised. It displays confirmed
success only for exact terminal/session/pane/verifiedPane identities. Failure or
an uncertain RPC outcome says `Focus not confirmed`; there is no automatic
mutation retry. This action does not enable terminal input or ACP control.

All focus subprocesses share a three-second total deadline and 64KiB per-command
stdout cap. Nonblocking draining prevents pipe-capacity deadlocks. An exclusive
process group allows cleanup of only that command and its descendants, including
inherited stdout pipes. Attach's existing identity lookup uses the same helper.

Compute placement: local, bounded focused Rust/Swift tests with two jobs each;
no GPU, remote compute, installation, deployment, or global configuration change.
No live Herdr session was inspected or focused. Tests use isolated executable
and loopback protocol fixtures. External docs-5 product paths were checked; no
HarnessDesk dossier was found. This repository-local change needs no cross-repo
extraction or migration.

Acceptance remains open for actual configured Herdr version/profile behavior,
real host/device UI interaction, and signed installation. This task does not
qualify wake-from-sleep, OS application foregrounding, or full-product coverage.

## Focused validation

Local results on 2026-10-17 Pacific:

| Gate | Result |
| --- | --- |
| `cargo test ... terminal::focus_tests` | 3 passed, 0 failed; 3.35s test runtime |
| `cargo test ... wire_tests::terminal_focus_is_dispatched_and_rejects_unknown_terminal` | 1 passed, 0 failed |
| `cargo test ... wire_tests::capability_advertisement_tracks_real_herdr_availability` | 1 passed, 0 failed |
| `swift test --package-path Packages/HarnessDeskCore --jobs 2 --filter RemoteTerminalFocusTests` | 2 passed, 0 failed; 0.334s test runtime |
| `cargo clippy --manifest-path bridge/Cargo.toml --locked --jobs 2 --tests -- -D warnings` | passed |
| `cargo fmt --manifest-path bridge/Cargo.toml --check` | passed |
| Python fixture syntax + `git diff --check` | passed |

Rust used `--locked --jobs 2`, explicit macOS SDK/deployment target, and an isolated
`.qualification/target` directory. Tests demonstrated timeout and cleanup for the
owned hung child and bounded return when a descendant inherited stdout. Native
model tests used the production JSONRPCClient; unsupported focus sent no request,
wrong focused-pane confirmation and RPC denial never appeared as success, and
focus did not attach a terminal or enable input.

The PR base was absent remotely and was published separately, without force, as
`feat/terminal-focus-wake-20261017` at the exact baseline SHA above. No changes were
made to the original primary worktree. No product coverage or live E2E gate is
claimed from these focused tests.
