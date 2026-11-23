# Win HC implementation — status (2026-11-23T22:10Z)

## Distinguish the two claims

| Claim | State | Evidence |
|---|---|---|
| **Source edits exist and compile** | PASS | `cargo check --all-targets` (unix) and `cargo check --all-targets --target x86_64-pc-windows-msvc` both exit 0, zero warnings. Run 2026-11-23T22:03–22:04Z. |
| **Working restore against live Herdr Core** | **NOT RUN** | No `--host core` invocation has executed against the desk yet. No binary has been built for Windows. Nothing has been typed into any terminal by this code. |

Do not read the compile result as a working restore. It is not.

## What is implemented (source, uncommitted)

New:

- `src/hc.rs` (261 lines, ungated) — the single mapping from HC terminal records to
  `LivePane`/`LiveSnapshot`: `SPACE_LABEL`/`TAB_LABEL`/`SESSION_LABEL`, `pane_id`/`tab_id`/
  `address_of`, portable `existing_folder`, `identity()` filter (plain alnum ids only; skips
  parked, unlabeled and remote `vps`/`t7`), `live_pane`/`live_snapshot` (Unix, no labels),
  `live_pane_labeled`/`live_snapshot_labeled` (Windows, `label_session`), unit tests.
- `src/hcwin/mod.rs` (18) — `host`, `paths`, `rpc`; re-exports `WindowsCoreHost`.
- `src/hcwin/paths.rs` (89) — derives pipe candidates in order (`--socket`, `HC_SOCKET`,
  `herdr-core-<user>-<session>.sock`, `herdr-core-default-<session>.sock`, `<session>.sock`) and
  **proves each by asking `hello`**; `resolve()` returns the answering client plus per-candidate
  failure text so a miss is reported, not guessed.
- `src/hcwin/rpc.rs` (229) — blocking JSON-RPC over `interprocess::DuplexPipeStream<Bytes>` with a
  dedicated reader thread; replies matched by id; caller-side `recv_timeout` (Windows pipes have no
  read timeout); notifications drained; unknown reply id ⇒ protocol fault; `RpcError` details
  redacted; any non-`RpcError` failure sets `broken = true` and every later call refuses, so a
  mutation is never retried; validates `framed == false`, captures `version`.
- `src/hcwin/host.rs` (154) — `WindowsCoreHost: Host` over `terminal.list`, `terminal.get`,
  `terminal.send` with `"if": "idle"` at the wire; `ProcessInfo` derived from the foreground job
  (idle iff `foreground.pid == shell pid`); `last_send`/`send_report` captures the core's own reply;
  `supports_layout() = false`, `reports_agent_sessions() = true`.

Modified:

- `src/core/host.rs` — duplicated mapping block deleted, replaced by
  `pub use crate::hc::{...}`.
- `src/session_store.rs` — `agent_of_id()` resolves a session id to an `AgentKind` only when
  **exactly one** of `~/.jcode/sessions` / `~/.kcode/sessions` holds `<id>.json`; zero or two ⇒
  `None` (fail closed).
- `src/transport.rs` — `Host::send_report() -> Option<Value>` (default `None`), plus a
  `impl Host for Box<dyn Host>` forwarding impl so a host can be chosen at run time.
- `src/lib.rs` — `pub mod hc;` (ungated), `#[cfg(windows)] pub mod hcwin;`.
- `src/winapp.rs` — `--host core|tui` (default `tui`, so existing behaviour is unchanged);
  all four transport call sites route through `open_host()`; restore records the host's own
  `send` reply as `sent[i].host_reply` so a send is evidenced by the core's answer, not by the
  absence of an error.

## Blockers

1. **No Windows binary yet.** `cargo build --target x86_64-pc-windows-msvc` has not run; a
   Windows link needs the MSVC linker, which this Mac does not have for `-msvc`.
2. **Live validation is deliberately unstarted** because it must use freshly created scratch
   terminals only, never the 30 live panes.

## Next steps, in order

1. Build a Windows binary (desk or `nixos` cross via `x86_64-pc-windows-gnu`).
2. Create 2 scratch HC terminals, `--host core save`, prove `terminal.list` identity mapping.
3. `--host core restore --dry-run`, then a real restore into one scratch pane; read back the
   pane's content to prove the command actually arrived.
4. Commit: `feat(windows): speak to Herdr Core over its named pipe`.
