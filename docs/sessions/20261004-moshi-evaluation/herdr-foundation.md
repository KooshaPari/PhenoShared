# Herdr as a Moshi/Jcode/Forge Foundation

Research date: 2026-09-27  
Scope: read-only inspection of the installed Herdr CLI, its installed Jcode/Forge integration markers and local cockpit plugin, Moshi's Herdr docs, and public Herdr docs/source. No screenshots, installs, or runtime mutations.

## Finding

Herdr is a strong reuse layer for the remote-terminal/status portion of the problem. It already separates opaque pane identity from agent session identity, supports custom state/session reporters and display labels, keeps PTYs alive across client disconnects, exposes prompt/read/wait control over CLI/socket, and is already first-class in Moshi for session/workspace/tab attach and deep links. Local `herdr integration status` reports Jcode and Forge targets as current v1. This supports a practical flow of status alerts plus a deep link into the right Jcode/Forge terminal pane.

Herdr is not a native mobile chat client. Its pane output is terminal text, and its control API sends terminal input. It does not expose a structured conversation transcript or typed approval/question response model comparable to Moshi Chat View. Use Herdr to map and reopen a terminal session; use a Jcode-backed transcript adapter or a first-party Moshi integration for native chat.

## Local evidence and limits

- Installed CLI: `herdr 0.9.1`. `herdr integration status` reported `jcode: current (v1)` and `forge: current (v1)`. This proves the installed CLI considers those integration files present/current; it is not an end-to-end runtime event/restore test.
- The installed target list is broader than current public docs: local CLI accepts `jcode` and `forge`; the public `herdr.dev/docs/integrations` matrix and target list do not mention either. Treat the installed version as a local/custom build or a docs/build skew until its exact source revision is identified.
- Installed `~/.jcode/herdr-agent-state.sh` is deliberately a no-op. Its comments say Jcode's client crate reports `pane.report_agent_session` using the Jcode session ID, and that this hook exists as an integration marker to avoid duplicate reports. This confirms intended separation: Herdr pane IDs such as `wN:pN` identify terminal location; Jcode `session_*` values identify conversations.
- Installed `~/.forge/herdr-agent-state.sh` is also a no-op, but its comments refer to the Jcode client crate and `source jcode:` rather than Forge. Consequently, the local “Forge current” marker does not prove Forge session IDs are being reported correctly. Herdr's own screen/process detection may still provide lifecycle state; verify the live state/session object before relying on it.
- The local Agent Cockpit plugin at `~/.local/share/herdr/plugins/herdr-agent-cockpit/herdr-plugin.toml` subscribes to pane created/closed/focused events, offers scan/dashboard/prompt actions, and uses `pane_id` as the state-file key. Its scanner guesses `jcode` and `forgecode` from pane labels/terminal titles; its prompt script sends text plus Enter to a pane. It does not parse assistant/user messages or implement structured approve/deny actions.
- A separate local `~/bin/jcode-herdr-report` hook maps Jcode lifecycle events to `working`, `idle`, `blocked`, and `done`, writes `pane.report_agent`/display metadata, and records the Jcode session ID in its own pane-keyed state file. This provides local example behavior, not proof that Moshi Chat View supports the same transcript source.

## Reusable interface and behavior

Herdr's public integration guide says custom agents may report lifecycle state with a stable source and `pane.report_agent`; `blocked` can describe a user-decision gate. Reports can include a native session ID/path, or report identity separately with `pane.report_agent_session`. `pane.report_metadata` can set a display-only agent label without taking over lifecycle authority. Automatic session restore also requires Herdr to know the agent launch/resume command. [Integrations](https://herdr.dev/docs/integrations/), [Socket API](https://herdr.dev/docs/socket-api/).

The installed CLI exposes pane `read`, `send-text`, `send-keys`, `wait-output`, and `report-agent` commands, plus agent `prompt`, `read`, `wait`, and `attach`. Thus Herdr can provide the correct remote terminal destination and keyboard prompt delivery. Moshi's Herdr integration lists active Herdr sessions, carries session/workspace/tab context into agent inbox events, supports deep links to Herdr workspaces/tabs/panes, and offers its shortcut panel. [Moshi + Herdr](https://getmoshi.app/docs/herdr), [Moshi multiplexer matrix](https://getmoshi.app/docs/multiplexer), [Moshi notifications](https://getmoshi.app/docs/notifications).

These interfaces support:

- **Remote terminal:** yes, through the normal Moshi SSH/Mosh terminal attached to a Herdr session.
- **Jcode/Forge lifecycle card/status:** feasible if the local integration emits trustworthy semantic status and pane/session metadata. Validate live events; installed-file status alone is insufficient.
- **Completion/blocked push:** feasible through Moshi's documented host event endpoint or a managed Moshi integration. A Herdr `blocked` status is not itself a Moshi approval decision.
- **Reopen exact pane:** feasible when workspace/tab/pane IDs are current and passed via the documented Herdr deep-link grammar.
- **Full transcript, phone Chat View, tool cards, typed questions, same-operation Approve/Deny:** not supplied by Herdr's public API. Herdr's API exposes pane output and terminal input; an adapter must still consume Jcode's structured ACP/daemon events, and approval semantics must be implemented by the harness/Moshi integration.

## Product-source and license provenance

Herdr has public source at [GroepOnline/herdr](https://github.com/GroepOnline/herdr), and the repo README describes native panes, socket/CLI automation, plugins, remote attach, and source builds. However, current licensing evidence conflicts: the repository's `main` [LICENSE](https://raw.githubusercontent.com/GroepOnline/herdr/main/LICENSE) declares AGPL-3.0-or-later plus commercial licensing, while a post on the official [herdr.dev blog](https://herdr.dev/blog/herdr-is-joining-y-combinator/) says the runtime switched to Apache-2.0. The local `0.9.1` binary's exact source tag and applicable license were not established. Use the installed CLI/socket contract without a fork for the adapter baseline; if copying or modifying Herdr source, first pin the actual binary's release/source and reconcile the license for that version.

## Recommendation

Use Herdr as the pane/session locator and durable terminal backend. Feed semantic status and the native Jcode session ID from the harness into Herdr, then use Moshi's existing Herdr session/deep-link/terminal surface for remote attach and alerts. This is a low-cost supported path for both agents if their local integration reports are validated.

For Chat View, keep a separate adapter boundary: Jcode ACP or its shared daemon can provide history, live events, prompt, and cancellation, while a Codex-shaped projection remains an experimental Moshi compatibility option. Herdr's pane ID must never be substituted for Jcode's session ID; both belong in an explicit mapping keyed by host + Herdr session/workspace/tab/pane + Jcode session ID. If Herdr is unavailable on a host, the same Jcode adapter can attach to the shared Jcode daemon directly and the remote-terminal fallback can use tmux.

## Acceptance checks before claiming native parity

1. On the exact installed Herdr build, run a short Jcode and Forge session and inspect `herdr agent get`/`pane get` plus `agent explain` to verify live state, display label, stable pane ID, and the correct native session ID. Repeat after detach/reattach; do not infer success from `integration status`.
2. Send a harmless text prompt to each existing pane using the exposed terminal-control path and prove the same conversation receives it; verify it does not start a second agent or target a neighboring pane.
3. Verify Moshi can deep-link from inbox to the exact workspace/tab/pane and returns to the same Herdr TUI. Treat a Chat View button, structured transcript, or typed approval as a separate gate.
4. Verify Jcode/Forged blocked states cause a notification and link back to the pane; ensure no mobile Approve/Deny action is shown unless the harness has a real pending operation and a tested exact decision callback.
5. Pin local Herdr 0.9.1 to its build/source and license before planning any Herdr fork; public current docs and local installed integration targets differ.
