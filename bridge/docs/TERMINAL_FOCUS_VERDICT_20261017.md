# terminal/focus — Herdr capability verdict (2026-10-17)

## 1. The Herdr verb that actually exists

**`herdr agent focus <target>`** is the correct, existing raise verb. It is **absolute**,
not relative, and it accepts a **public pane id** (`w7:p1M`) as `<target>`.

Two distinct verbs exist and must not be confused:

| Verb | Semantics | Source |
|---|---|---|
| `herdr agent focus <target>` | **Absolute.** Resolves target → `(ws_idx, pane_id)`, then calls `focus_pane_in_workspace` | `src/app/agents.rs:75-88` |
| `herdr pane focus --direction <dir>` | **Relative only.** Steps from `--pane` to a *neighbour*; `--direction` is required | `src/cli/pane.rs:294-303` |

Code trail proving `agent focus` is absolute:

- `src/cli/agent.rs:468` `fn agent_focus(args: &[String])` — takes exactly one positional arg,
  rejects 0 or >1, sends `Method::AgentFocus(AgentTarget { target })` with id `cli:agent:focus`.
- `src/app/api.rs:1179` `Method::AgentFocus(target) => return self.handle_agent_focus(request.id, target)`.
- `src/app/api/agents.rs:55` `handle_agent_focus` → `self.focus_agent_target(&target.target)`.
- `src/app/agents.rs:75-88` `focus_agent_target`:
  ```rust
  let resolved = self.resolve_agent_target(target)?;
  self.state.focus_pane_in_workspace(resolved.ws_idx, resolved.pane_id);
  ```
  There is no direction and no neighbour lookup — it focuses the resolved pane directly.
- `src/app/terminal_targets.rs:74-104` `resolve_agent_target` resolves the target string by
  **public pane id first**, then by unique agent name. A pane id therefore cannot be ambiguous.

**No walk is required.** The relative-only constraint applies solely to `herdr pane focus`.

### Live verification

```
$ herdr --session default agent focus "w7:p1Q"
{"id":"cli:agent:focus","result":{"agent":{...,"focused":true,"pane_id":"w7:p1Q",...}}}

$ herdr --session default agent focus "nonexistent-agent"
{"error":{"code":"agent_not_found","message":"agent target nonexistent-agent not found"},"id":"cli:agent:focus"}
```

## 2. Diff summary

Commit `a83194dcf9b05ed8aa829da6f0ef2d56ba62778e`, branch `feat/terminal-focus-wake-20261017`
(3 files, +191 / -3):

```
 bridge/src/rpc.rs        |  11 +++--
 bridge/src/terminal.rs   |  64 +++++++++++++++++++++++++
 bridge/src/wire_tests.rs | 119 +++++++++++++++++++++++++++++++++++++++++++++++
```

- `terminal.rs` — new `run()` helper (shells `herdr --session <s> …` the same way
  `verify()` already does, parses the JSON envelope, maps an `error` body to
  `PermissionDenied`), new `pub fn focus()`, new `pub fn focus_available()`.
- `rpc.rs` — registers `"terminal/focus"` in the dispatch table, routed **before**
  `terminal::handle` because it is stateless (no `connectionId` UUID is required).
- `wire_tests.rs` — two tests plus their App/connection fixtures.

## 3. Verification logic (the false-success guard)

`focus()` never returns `{"focused":true}` on assumption. It performs a two-signal check:

1. **Primary signal** — `herdr agent focus <pane_id>` returns
   `ResponseResult::AgentInfo { agent }`. The code asserts `agent.pane_id == target.pane_id`;
   otherwise it returns an error (`"Herdr focused an unexpected pane"`).
2. **Cross-check** — `herdr pane edges --current` reads
   `result.edges.layout.focused_pane_id`. If that does not equal the target pane id it
   returns an error (`"Herdr did not raise the requested pane"`).

Only when **both** agree does it return
`{"focused":true,"terminalId":…,"paneId":…,"sessionId":…,"verifiedPaneId":…,"agent":…}`.

`herdr pane current` is deliberately **not** used. It is unreliable — observed reporting
`w7:p1Q` with `"focused":false` while the authoritative `edges` layout reported
`w7:p1M` as focused on the same session. Trusting it would produce a false `focused:true`.

Both error paths surface as JSON-RPC `-32004 "terminal focus denied or unavailable"`,
so a caller cannot mistake a failed wake for a successful one.

## 4. Capability-advertisement fix

`rpc.rs` had a truthfulness bug: `bridge/health` hardcoded `"herdrTerminal":false` while
`bridge/initialize` advertised `terminalAttach`/`terminalInput`/`terminalResize` from real
config — the two answers could never agree.

Both are now derived from one predicate, `crate::terminal::focus_available(app)`
(`herdr.is_some() && !terminals.is_empty()`):

- `bridge/health` → `"herdrTerminal": crate::terminal::focus_available(app)`
- `bridge/initialize` → same predicate, now also advertising `"terminalFocus":"1"`

A host without Herdr configured now reports `herdrTerminal:false` **and** omits the
terminal capabilities, which is consistent and truthful.

## 5. Test results (verbatim)

```
$ cd bridge && cargo test -p harnessdesk-bridge
running 27 tests
...
test wire_tests::terminal_focus_is_dispatched_and_rejects_unknown_terminal ... ok
test wire_tests::capability_advertisement_tracks_real_herdr_availability ... ok
test lifecycle::tests::shutdown_stops_adapter_and_pty_and_removes_owned_socket ... ok
...
test result: ok. 27 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 165.99s
```

```
$ cargo check --tests -p harnessdesk-bridge
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 34.74s
```

**Flake note (honest reporting).** An *earlier* full-suite run reported
`lifecycle::tests::shutdown_stops_adapter_and_pty_and_removes_owned_socket ... FAILED`
(`assertion failed: TcpStream::connect(address).await.is_err()`, `src/lifecycle_tests.rs:128`).
That test asserts a closed port refuses reconnect and is a timing-sensitive rebind test; it
does not touch `rpc.rs`, `terminal::focus`, or `focus_available`. It **passed** in isolation
and passed again in the subsequent full run above. Treated as a pre-existing flake, not a
regression from this change. No lifecycle/socket file is in the commit's diff.

## 6. How to verify on your machine

```bash
cd /Users/kooshapari/CodeProjects/Phenotype/repos/HarnessDesk
git checkout feat/terminal-focus-wake-20261017
cd bridge && cargo test -p harnessdesk-bridge          # expect 27 passed
```

Then confirm the verb against your live Herdr session, using a `terminalId` from your
bridge config whose `paneId` / `herdrSession` are real:

```bash
# baseline: what is focused right now (authoritative)
herdr --session <herdrSession> pane edges --current | python3 -c \
  'import json,sys; print(json.load(sys.stdin)["result"]["edges"]["layout"]["focused_pane_id"])'

# raise the pane via the raw verb the bridge shells out to
herdr --session <herdrSession> agent focus <paneId>

# re-check: must now equal <paneId>
herdr --session <herdrSession> pane edges --current | python3 -c \
  'import json,sys; print(json.load(sys.stdin)["result"]["edges"]["layout"]["focused_pane_id"])'
```

Over the wire, against a paired device:

```json
{"jsonrpc":"2.0","id":1,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"<device>"}}
{"jsonrpc":"2.0","id":2,"method":"bridge/health"}
{"jsonrpc":"2.0","id":3,"method":"terminal/focus","params":{"terminalId":"<terminalId>"}}
```

Expected: `capabilities.terminalFocus == "1"`, `herdrTerminal == true`, and
`result.verifiedPaneId == result.paneId`. If the pane cannot be raised you get
`error.code == -32004` — never a false `focused:true`.
## Post-merge reconciliation (2026-10-31, onto `main` @ 7741d4c7)

This document is the original PR #25 verdict. When it was re-landed onto `main`, two
of its statements were superseded by the rebase, and this section is authoritative:

- `crate::terminal::focus_available(app)` **no longer exists**. The single predicate is now
  `crate::terminal::readiness(app, device).iter().any(|t| t["focusAvailable"] == true)`,
  which is device/pane-scoped rather than global. `capabilities.terminalFocus` and
  `bridge/health.herdrTerminal` both derive from it, so a device is never told a pane is
  focusable unless that pane verified live for *that* device.
- The `terminals` array in `bridge/initialize` keeps **`main`'s `Native`-only authorization
  gate** (`if connection.authorization == AuthorizationClass::Native { terminals } else { vec![] }`).
  The published verdict returned the pane-scoped rows unconditionally; that would have
  widened disclosure to `WebReadOnly` connections, which `readonly_tests` asserts must
  receive `terminals == []`. Pane-scoping is additive to that gate, not a replacement.
