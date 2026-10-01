# Moshi virtual Codex experiment

Status: experimental; **not full Jcode/Forge support**. No production installation.

The installed `moshi-hook 0.3.25` gateway read a synthetic, isolated Codex-format
transcript and streamed both `backlog` and a later `append`. Direct source `jcode`
returned HTTP 400. The app's private parser, pane registration, visible header
alias, prompt/cancel routing and approval handling remain unproven.

| Gate | Observed result |
| --- | --- |
| Isolated config/state/socket | Passed under macOS sandbox |
| Independent Codex state root | Passed; synthetic fixture only |
| `source=codex` transcript lookup | HTTP 101, synthetic backlog |
| Append streaming | Synthetic appended message received |
| `source=jcode` registration shortcut | HTTP 400; rejected |
| Distinct Jcode/Forge virtual IDs | Four unit tests pass |
| Visible transcript identity | Label preserved in raw gateway row |
| Native app header identity | UNKNOWN; app not exercised |
| Custom pane registration | UNKNOWN; no live panes altered |
| Same-session prompts/cancel | Not exercised |
| Questions/approvals | Disabled in this experiment |

A raw gateway row is not proof that the native app renders it correctly. The
visible fixture label is `Jcode [virtual Codex]`; the internal parser key remains
`codex`. If the app cannot preserve the visible identity in its header/inbox,
reject this compatibility route rather than ship misleading harness identity.

## Reproduce

Run from this repository on macOS with the installed CLI:

```sh
python3 -m unittest discover -s tools/moshi-compat -p 'test_*.py' -v
python3 tools/moshi-compat/probe.py
```

The probe uses a fresh temporary tree and removes only that tree afterward. It
starts and terminates only its own child daemon. It does not invoke install,
pair, service, update, hook registration, tmux or Herdr commands. No real session
is loaded; no provider API request, push, screenshot or recording occurs.

The child receives explicit MOSHI_CONFIG_DIR, MOSHI_HOOK_CONFIG_DIR,
MOSHI_STATE_DIR, MOSHI_SOCKET_PATH, XDG_CONFIG_HOME, XDG_STATE_HOME and CODEX_HOME
values inside the temporary tree. No HOME override is used. Settings disable
background discovery, port scanning and usage collection. The daemon uses an
unused loopback gateway port, a loopback API base URL and no host pairing.
Sandbox policy denies all writes outside the temporary tree and reads of normal
Codex/Moshi state; network access is limited to local sockets/loopback. If the
isolation preflight fails, the daemon is not started.

The first preflight failed because `/var` is a macOS alias of `/private/var`.
Resolving the temporary path before constructing the sandbox profile fixed that
isolation path mismatch. `probe-result.json` records the successful run, including
socket-only/no-HostID and usage-disabled observations. No license checks or
entitlements were bypassed; no app trial/paid action was attempted.

## Schema provenance and boundaries

Projection is a deliberately small synthetic subset: session_meta followed by
response_item/message records. It is not a claim to implement every Codex event.
The fixture generator supports Jcode and Forge namespaced UUIDs and never writes
into an existing state directory. It rejects the normal or environment-selected
Codex home, including symlink aliases. No genuine transcripts or credentials
were read or copied into fixtures.

Primary source pin: OpenAI Codex
`32f578485143354d1c321840a3e990aabdbaca9c` (retrieved 2026-09-27):

- [Rollout envelope](https://github.com/openai/codex/blob/32f578485143354d1c321840a3e990aabdbaca9c/codex-rs/history/src/lib.rs)
- [Rollout wire variants](https://github.com/openai/codex/blob/32f578485143354d1c321840a3e990aabdbaca9c/codex-rs/history/src/rollout_payload.rs)
- [Session metadata](https://github.com/openai/codex/blob/32f578485143354d1c321840a3e990aabdbaca9c/codex-rs/protocol/src/protocol.rs)
- [Response item content](https://github.com/openai/codex/blob/32f578485143354d1c321840a3e990aabdbaca9c/codex-rs/protocol/src/models.rs)
- [Moshi transcript diagnostics](https://getmoshi.app/docs/debug-chat-view)

Moshi's docs describe newer CLI versions too; this receipt applies only to the
observed 0.3.25 host gateway. The client/native ACP route remains the primary
implementation; this experiment supplies a bounded fallback feasibility result.

## Additional negative controls

The actual gateway replay returned the original messages plus the appended
message after reconnect. A missing Forge virtual UUID returned an empty backlog
(totalLines 0), not the Jcode transcript; version 0.3.25 therefore differs from
the newer documentation's suggested missing-transcript HTTP 404 behavior.
A malformed synthetic JSONL row was skipped while the three valid message rows
remained readable; a later valid row after the malformed one was also recovered.
`probe-result.json` retains these exact frames.

A separate sandbox negative control attempted to create a harmless file in a
second temporary directory outside the allowed root. The OS denied the write,
and the file remained absent. The probe will not launch its daemon unless this
negative control passes. This proves enforced write confinement rather than
assuming environment-variable isolation. No genuine configuration or session
file was used as a write target for the control.


## October1 source-only routing checkpoint

The experiment remains a synthetic, read-only feasibility probe. It does not
register a Moshi pane or implement a usable Jcode/Forge adapter. The literal
`Jcode [virtual Codex]` / `Forge [virtual Codex]` label, synthetic origin and
`actionsEnabled: false` remain explicit; native header rendering is UNKNOWN.

`routing.py` adds an in-memory fixture contract with separate host, harness,
native session, pane and virtual session identities. Only explicitly synthetic
host/session/pane names can register. Unknown, mismatched, duplicated or revoked
bindings fail closed. Projection preserves the route's exact virtual ID and
records its native fixture session/pane. Every action except transcript lookup
is rejected, including prompt, cancel, approval and terminal input. No external
process, socket or harness action is invoked by this router.

The installed gateway probe now denies reads of the caller's canonicalized
custom CODEX_HOME as well as normal Codex home (including symlink aliases).
Fixture validation occurs before directory creation. All writes remain subject
to the existing OS sandbox allow-root policy. The daemon was not rerun for this
checkpoint; these sandbox policy changes are source evidence only.

Twelve lightweight Python tests passed without bytecode output. They cover
projection identity, isolated roots, alias rejection, binding mismatch, pane
conflicts, revocation and mutation denial. No build, download, installation,
real pane registration or genuine Codex action/state access was performed.
Last reported disk headroom was277MiB; this stage created only small source/docs.

Next gates: sandboxed gateway requalification when resources permit; actual
Moshi header/registration evidence through an explicitly isolated app profile;
then an independently authorized exact-session adapter/control design. Do not
enable actions or point Moshi at genuine Codex state to bypass those gates.

### Independent review repair

Root guards now compare normalized path components in both ancestor directions,
conservatively rejecting case/Unicode aliases even on case-sensitive volumes.
An actual case-insensitive-volume regression verified that differently cased
fixture paths refer to the same directory and remain blocked. All18 tests pass.
Host/pane UUID inputs use a JSON array, so embedded colons cannot alias another
pair. These remain synthetic controls; real pane/action support is disabled.
