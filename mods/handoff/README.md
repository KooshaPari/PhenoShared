<!--
SPDX-FileCopyrightText: 2026 Phenotype
SPDX-License-Identifier: Apache-2.0
-->

# handoff

A guided handoff, and only the guidance. The screen walks one piece of work
from a typed scope through a machine verdict, an agent claim and a human
attestation, and stops at a recorded handoff that **nothing sends**.

There is no delivery here. The last state a handoff can reach is `ready`, and
every payload carries `delivery: "not delivered (fixture only)"`. No button
runs a program, writes a file, opens a socket or types into a terminal. The
mod does not import a host write, a process spawn or a network call, and a
test asserts that by scanning the three source files.

## Why a fixture

The event log this mod replays is a constant in `fixture.js`, mirrored in
`fixtures/handoff.json`. A test asserts the two agree, so the file on disk
cannot drift from the module the shell loads. That makes the screen reviewable
before any question of where a real log would come from is settled: you can
read what the three cells do without standing up a store, and the fixture is
the same shape a real log would take.

## The four steps

| Step | Reached when | What is left to do |
|---|---|---|
| Scope | any field is invalid | fill the form |
| Evidence | the form is valid, no machine verdict | get a machine verdict |
| Review | the machine verdict is `PASS`, no agent claim | get the agent to confirm |
| Handoff | `PASS`, agent confirmed, no human attestation | attest |

`ready` is the fifth state, and the rail does not paint it: it is what the
Handoff step looks like once the attestation is in. `blocked` is off-rail too,
because it is not a step forward.

## The three cells

A cell is never blank and never optimistic:

| Cell | States | Who sets it |
|---|---|---|
| Machine | `PASS` / `FAIL` / `BLOCKED` / `STALE` / `UNKNOWN` / `NOT_RUN` / `N/A` | the form's command, when someone ran it |
| Agent | confirmed / not confirmed | the agent, by claiming it |
| Human | attested / not attested | a person, by saying so |

Two rules, and the tests hold them:

1. **A failed machine check blocks, whatever anyone attests.** `FAIL`,
   `BLOCKED` and `STALE` all stop the handoff. An attestation is a statement
   that a human looked, not a statement that the machine was wrong.
2. **An attestation does not pass an unconfirmed agent claim.** The human
   attests to the agent's claim; if there is no claim, there is nothing to
   attest to.

`UNKNOWN` is what a cell says when nothing recorded a verdict. It is never
`PASS`, and `STALE` is never `PASS`.

## The log

Every accepted change is a record, and the log only grows:

| Record | Written when |
|---|---|
| `handoff.opened` | the ledger is created |
| `form.set` | a field's value changed **and was committed** |
| `cell.set` | a cell changed |
| `handoff.ready` | the handoff was recorded, once |
| `handoff.reset` | the form was cleared; the log keeps every earlier record |

Idempotency lives in `applyEvent`, and it is object identity, not string
comparison:

- The same record applied twice returns the **same ledger object** and
  `duplicate:same-id`.
- A second `handoff.ready` with an id of its own returns
  `duplicate:already-ready`.
- `handoff.ready` in any stage but `ready` returns `rejected:not-ready`.
- A rejected record consumes no id, so the next record keeps its place.
- `first` is the first record ever accepted and never moves. `last` is the
  last one accepted. A reset appends, so both stay true across it.

Typing is not an event. `commit()` only records when the value actually
changed, so holding a key on a text field produces one record, not forty.

## Redaction

`redact()` replaces credential-shaped values with `<redacted>` before anything
is displayed or recorded: `sk-…`, `ghp_…`, `github_pat_…`, `AKIA…`,
`xox[bpar]-…`, a private-key header, and `Bearer …`. Evidence you paste into a
cell is redacted on write, and the preview and the log line are redacted on
read. There is no setting to turn it off.

## The gates

Run all three before calling a change done:

```bash
node mods/handoff/test/handoff.test.mjs      # 27 tests, no dependencies
npx tsc --noEmit -p mods/handoff             # typecheck, needs gpui-kit.d.ts
herdr-app check mods/handoff                 # load, describe, materialize
```

`tsc` needs `gpui-kit.d.ts` next to the source. It is generated and
git-ignored, so run `herdr-app types mods/handoff` once first. `tsconfig.json`
is committed; `jsconfig.json` is not, and is not used.

Each gate has been proven to fail on a mutation and then been reverted:

| Mutation | Caught by |
|---|---|
| the blocking verdicts stop blocking | `N1`, `N9` |
| an unconfirmed agent claim advances | `A5`, `N2`, `N3`, `N9` |
| `handoff.ready` no longer requires a ready stage | `N3` |
| a duplicate id is accepted again | `A7`, `A8` |
| `redact()` stops redacting | `A14` |
| `render()` throws | `herdr-app check` |
| a value contradicts its declared type | `tsc` |

## Where `Input` lives

`Input` and `InputState` are declared in **`gpui-base`**, not `gpui-kit`.
`herdr-app types` writes one flat `.d.ts` that makes them read as one module,
so importing them from the kit typechecks and then fails `herdr-app check`
with `Could not find export 'Input' in module 'gpui-kit'`. The check resolves
the real module; the `.d.ts` does not show the boundary.

## Testing traps this mod already paid for

- **`cmd | tail` reports tail's exit code.** `herdr-app check` prints the
  reason and then a `check failed:` line; a pipe hides a failing exit. Test the
  command directly, or use `PIPESTATUS`.
- **A member access is not a host call.** `Object.keys(...)` matches a naive
  `keys\(` scan, so the read-only test uses a lookbehind and only matches a
  bare `keys(`, `send(`, `exec(`, `interrupt(` and `fetch(`.
- **`lastOutcome` is a diagnostic, not state.** Replaying a log twice reports
  duplicates on the second pass; every durable field and the rendered preview
  are still identical, and that is what the replay test asserts.
