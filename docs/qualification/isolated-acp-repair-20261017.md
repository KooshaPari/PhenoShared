# Isolated ACP sandbox repair: 2026-10-17

Outcome: actual macOS isolation controls and persisted archive discovery pass.
Passive history replay fails explicitly under the preserved Mach restriction.
This is adapter qualification evidence; native UI and user accepted CVP remain unqualified.

## Exact boundary

The old strict profile killed even `/usr/bin/true` with SIGABRT before main.
The owned crash report identified dyld `ignition_halt`, `boot_boot`, and
`CacheFinder`. Allowing only `(allow file-read* (literal "/"))` repaired startup.
Allowing global metadata or `/private/preboot` reads did not repair it.
Literal `/` does not allow descendant user files. A small compiled POSIX helper
avoids permitting the Xcode Python installation, Foundation, or Mach services.
Build placement: local CPU, tiny C helper; no heavy build or remote compute.
The helper and policy hashes are included in each private receipt.

Deny-default remains authoritative for original user home bytes, shared sockets,
TCP/UDP and Mach services, including credential/Keychain services. Only UNIX
endpoints under this run's owned root are allowed for bind, inbound and outbound.
There is no broad network or Mach allowance. Each process receives a minimal
explicit environment, copied pinned binary, private home/runtime, and process
group; timeout terminates that owned process group and returns failure.

| Actual OS control | Result |
|---|---|
| Open original archived file in original Jcode home | EPERM/EACCES denied |
| Create unique canary beside original file | EPERM/EACCES denied |
| Connect listening outside/shared UNIX endpoint | EPERM/EACCES denied |
| Connect listening loopback TCP endpoint | EPERM/EACCES denied |
| Write, seek and read owned file | Allowed |
| Connect listening owned UNIX endpoint | Allowed |

Adapter launch is gated on all six booleans and a zero probe exit. Missing,
false, non-boolean and aborted control results cannot authorize launch.

## Pinned real adapter and archive

KCode source claim: `5ad1daf749c87f51682834c211fa2b62a3810664`.
Binary SHA256:
`d649bc210a4dbcc29d6e501208d683d45e4a6191ba8a0bc58a2df32e8f89cb5a`.
Original closed Recovery record SHA256:
`db0e5b94d852f0538090ea429345dcf24c56ec7144d33c0ce465ff8cb0420563`.
Four messages; no environment snapshot; assistant final message. User task
provenance remains UNKNOWN. The archive is not labeled user validation.
Original and copied input hashes match; original hash remains unchanged.
No transcript content is included here or in public receipts.

Both isolated adapter process launches initialized, listed exactly that one
archive identity, rejected relative cwd, and exited zero. Discovery remains
successful after process close/reopen. No prompt or controller grant was sent.

## Passive load failure and next bounded repair

Explicit `--passive-load` sends `session/load` with
`_meta.jcode.interactionController=false`, owned cwd, and empty MCP server list,
then `session/close`, twice across separate adapter launches. At the exact source,
load subscribes with no session takeover and `continue_on_disconnect=false`.

Both attempts return load error `-32603`, then acknowledge close. No history
updates arrive. The owned server exits 101 with `system-configuration-0.6.1`
`dynamic_store.rs:154`, `Attempted to create a NULL object`. This is consistent
with daemon startup requiring a denied SystemConfiguration Mach service; the
precise service was not independently instrumented. No allowance was added.
Final runner reports `passive_failed` and exits nonzero for this result, while
preserving separate `discovery_status=discovery_pass`.

Next bounded task belongs to the KCode repo: inspect/repair offline daemon startup
so unavailable SystemConfiguration access is handled without panic or model
work, then rebuild a pinned candidate and repeat these same controls and replay.
Do not relax Mach access merely to make this qualification pass.

Private receipts: `~/.local/state/harnessdesk-heartbeat/audit/`:
`isolated-acp-repair-20261017.json` (discovery),
`isolated-acp-passive-repair-final-20261017.json` (final passive attempt).
Raw private output remains only under owned `/private/tmp/hd-acp-*` roots.

Validation: seven safety tests pass, Python compilation and `git diff --check`
pass; actual helper compiled with `-Wall -Wextra -Werror`; six actual OS controls
pass before each real adapter invocation. An independent unsandboxed owned-scratch
negative control proves the helper reports all four forbidden operations as
allowed when the OS boundary is absent, and exits nonzero. No screenshots or recordings.

Ledger receipt: implementation commit `0d28ce9` was validated by the seven
safety checks above; the following documentation commit records its validation
with separate canonical ledger trailers. No history was rewritten.
