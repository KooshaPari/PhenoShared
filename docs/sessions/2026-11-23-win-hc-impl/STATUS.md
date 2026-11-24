# Win HC implementation — status (2026-11-23T22:45Z)

## Distinguish the two claims

| Claim | State | Evidence |
|---|---|---|
| **Source edits exist and compile** | PASS | `cargo check --all-targets` (unix) and `cargo check --all-targets --target x86_64-pc-windows-msvc` both exit 0, zero warnings; `clippy -D warnings` on both targets. Commits `aff0fd1`, `a989514`, `acd2578`, `e11c8a1`, `e5e335d`, `b08719a`. |
| **Working restore against live Herdr Core** | **PASS (measured)** | `validate5` run on the desk 2026-11-23T22:41Z against core `0.1.22`: `save --workspace revivetest` rc 0 (2 panes), `interrupt` left A at its shell, `restore` rc 0 sent one command, A's screen shows that exact absolute-path command line and A's foreground is a NEW `python.exe`. Details below. |

The restore is proven by the terminal's own read-back, not by an exit code: the send was accepted by
core (`host_reply` present, no error) AND the terminal's own text changed AND the foreground
process is the restored program. The pane count that mattered was 2 scratch panes; the 30 live
panes were never addressed.

**Exact agent identity is proven separately and more strongly in `IDENTITY.md`** (same session,
2026-11-23T23:56Z): jcode and kcode both came back on `<exe> --resume <the id saved while they were
live>`, with the harness's own `client_sessions/<new pid>` mapping to the same id. Read that file for
the identity claim; the evidence below is the older `python.exe` restore.

### Measured restore evidence (desk, core 0.1.22, pipe `\\.\pipe\herdr-core-koosh-default.sock`)

```
STEP2  A foreground  C:\Python314\python.exe -c "import time; time.sleep(900)"   pid 10172
STEP3  save --workspace revivetest  rc=0  {"saved": 2, "session": "e9c275a1…"}
STEP4  snapshot: revivetest:pt6k command={kind:program, argv:[python.exe,-c,…]}   revivetest:pt6m command=null
STEP5  after terminal.interrupt, A foreground = pwsh.exe (idle shell)
STEP6  preview rc=0  plan: pt6k=candidate, pt6m=no_command
STEP7  restore --dry-run rc=0  sent:[pt6k = C:\Python314\python.exe -c "…sleep(900)"]
STEP8  restore rc=0  sent:[{pane_id: revivetest:pt6k, command:…, host_reply:{started:null,status:null,turn:0}}]  refused:[]
STEP9  A read tail ends with:  PS C:\Users\koosh> C:\Python314\python.exe -c "import time; time.sleep(900)"
STEP9b occurrences of `time.sleep(900)` in A's 400-line read: 5 before restore -> 7 after (one more execution)
STEP10 A foreground after restore: python.exe pid 6112  (new pid, was 10172)
STEP11 B foreground: pwsh.exe — untouched
```

`host_reply` is `{started:null,status:null,turn:0}` because a plain shell reports no status and
no turn; that is the core's honest answer, not a missing field.

### Finding: `terminal.send`'s `if` gate cannot be aimed at a plain shell

`rpc.discover` defines `if` as *"Only type if the status is exactly this"*, over
`IdleOrWorking` = the **program's own** 7501 words (`idle|working|done|blocked|error`). A pwsh
terminal never reports one, so an unconditional `{"if":"idle"}` is refused with
`status_mismatch` and nothing is typed — which is exactly what validator v4 hit. `host::run` now
reads the record first: a terminal that reports `idle` gets the wire gate, a terminal reporting
any other word is refused locally (`core terminal reports status <word>, not idle`), and a silent
terminal relies on the idle reading this host already took (`foreground.pid == shell pid`).

## What is implemented (source, committed)
 (source, uncommitted)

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
  `terminal.send` gated on the status the core actually reports (see the finding above); `ProcessInfo` derived from the foreground job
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

## Open, honestly

1. **The snapshot records `pane_id`, not the core address, and that is by design**
   (`SavedPane` has no `terminal_id`: a pane address is only true on one core, while `pane_id`
   such as `revivetest:pt6k` is the durable key). The address is re-derived from the live list at
   restore time, and a pane absent from that list becomes `missing_pane` rather than being typed
   into the wrong terminal. The `terminal_id: null` in the validator's snapshot dump is an absent
   field, not a lost one.
2. **The restore has only been proven for `allowed_programs = ["python.exe"]` and a shell whose
   program reports no status.** A terminal that reports a real agent status takes the `if: idle`
   path, which is untested on the wire.
3. **`tui` host is unchanged** (`--host` defaults to `tui`), so nothing about the existing
   behaviour is proven differently by this work.

## Tests

| Where | What | Result |
|---|---|---|
| desk (Windows) | `cargo test --lib hcwin` — the three `send_params` cases: silent terminal gets no `if`, an `idle` program keeps it, every other word is refused locally naming the word | 3 passed |
| Mac (unix) | `cargo test --lib` | 298 passed, 3 failed, 10 ignored — the 3 are `platform::tests::a_login_*`, unchanged and pre-existing (no `revive-login-stub` on the synthetic PATH) |

## Resumability gate (2026-11-24)

| Claim | State | Evidence |
|---|---|---|
| `restore` refuses a pane whose saved session has no record in the harness store | **PASS (measured)** | `hc-durable4.py` on the desk: every entry for the id moved aside, `store_empty_for_id= True`, `restore --dry-run` refused `sent=0`, `restore` refused with the pane still a shell and the id absent from its argv, then `resumed_with_record= True` after the entries were put back. `VERDICT ... PASS= True` |
| The harness keeps its own backup, so one missing file proves nothing | **PASS (measured)** | `hc-durable3.py`: with only `<id>.json` moved, `dir /b` shows `<id>.bak` beside it and the restore still resumed. `the_harness_own_backup_counts_as_a_record` unit test pins the gate to that |
| The release exe on the desk carries the refusal | **PASS (measured)** | `GATE_IN_EXE` over `E:\koosh\cargo-target\release\herdr-revive.exe` |
| Desk suite and clippy after the change | **PASS** | `durable.bat`: `TEST_EXIT=0` with `72 passed; 0 failed`, `CLIPPY_EXIT=0` |

Details, including the falsified exit-time claim and the four **UNKNOWN** items, are in
`RESUMABILITY.md` beside this file.

## Reproduce

```
ssh desk
cd C:\Users\koosh\Code\herdr-revive-hc && git pull && cargo build --release --bin herdr-revive
copy docs/sessions/2026-11-23-win-hc-impl/hc-validate5.py C:\Users\koosh\hc-validate5.py
cd C:\Users\koosh && python hc-validate5.py     # writes hc-validate5.log
```
Binary lands at `E:\koosh\cargo-target\release\herdr-revive.exe` (`CARGO_TARGET_DIR` is set on
that host). State dir `C:\Users\koosh\hcstate`, config `hcstate\cfg\config.toml`, scratch space
`revivetest`, terminals `hcscratch-a`/`hcscratch-b`.
