# Resumability: what a save promises, what the desk proved

Status date 2026-11-24. Scope: native Windows Herdr Core transport, `save` / `restore`.
Every claim below is either a command with its output or explicitly marked **UNKNOWN**.

## The gate

`src/session_store.rs` decides whether a saved agent command can be resumed, and
`restore` refuses the pane instead of typing a resume the harness would answer with
`No session found`. Units:

- `Durability::{Durable, Missing { store }, Unchecked}` from `durability()` / `durability_in()`.
- `missing_record(&CommandSpec) -> Option<String>` turns `Missing` into the refusal reason.
- `restore` pushes `{"pane_id", "why"}` into the `refused` array and sends nothing.
- `capture.rs` / `capture_windows.rs` add the same reason to the save-time warning
  (`saved exactly, but not resumable yet: <reason>`).

Rules, each one there to avoid a fabricated refusal:

| Rule | Why |
|---|---|
| Only `jcode` and `kcode` are checked | no store layout known for `claude`, `codex`, `gemini`, `copilot`, `cursor` |
| Empty session id, unknown layout, unreadable store → `Unchecked` | a claim revive cannot prove is not a refusal |
| `session_mode = Create` → never refused | a create launch resumes nothing |
| `CommandSpec::Program` → never refused | not an agent resume |
| Any entry in the store whose file stem is the id counts | see the `.bak` finding below |

## Finding 1: the exit-time claim was false

The first version of the doc comment said the harness writes `sessions/<id>.json` when
the session exits. Probe `hc-durable.py` measured the opposite: with agents started with
no `--resume` argv and one prompt turn each, `save --workspace durabletest1` found a
record already present while `kcode` was running
(`STEP5d_NOT_YET_DURABLE durable-k record= C:\Users\koosh\.kcode\sessions\...`).

The mechanism claim was removed. What is measured, and now what the doc says: when a
harness writes its record is its own business. `kcode` holds one while it runs; `jcode`
did not hold one a minute into a session but held one later.

## Finding 2: an agent rewrites its own record, so a mid-run removal proves nothing

Probe `hc-durable2.py` moved `<id>.json` aside while the agent was alive; `kcode`
re-created it before `restore` ran, and the restore resumed, correctly
(`STEP4b_RECORD ... exists= True`, then a resume). That is a fact about `kcode`, not a
gate defect. Consequence for probes: construct the absent state only after the agent is
dead and the pane is back at its own shell.

## Finding 3: `kcode` keeps a backup, and the backup is a record

Probe `hc-durable3.py` killed the agent first, then moved only `<id>.json` aside. The
restore still resumed. Not a defect: the same store also holds `<id>.bak`
(`dir /b C:\Users\koosh\.kcode\sessions\session_clover_…*` →
`….bak` and `….json`), and the gate counts any entry whose file stem is the id because
the harness will resume from that backup. Unit test
`the_harness_own_backup_counts_as_a_record` pins this.

## Probe 4: the refusal path, proven

`hc-durable4.py` (desk, `E:\koosh\cargo-target\release\herdr-revive.exe`, isolated
Herdr Core space `durabletest4`, structured HC replies only, no screen reads):

1. start `kcode` with no argv, one prompt turn, `save --workspace durabletest4`, and
   assert the snapshot holds the derived id exactly (`STEP5c_EXACT saved_with_this_id= 1`);
2. `taskkill` the agent, wait until `terminal.get` reports the pane back at its own shell
   (`STEP6b_IDLE IDLE_SHELL= True`);
3. move every store entry for that id out of `~/.kcode/sessions`, then re-scan:
   `STEP7_ENTRIES [<id>.bak, <id>.json]` → `STEP7_HELD ... left_in_store= [] store_empty_for_id= True`;
4. `restore --dry-run` → `refused` names the pane, the store and the id, `sent= 0`
   (`STEP8b_DRYRUN_RESULT`);
5. `restore` → `refused` again, `sent= 0`, pane still a shell with no argv carrying the
   id (`STEP10_REFUSED FG_IS_SHELL= True EXACT_ID_IN_ARGV= False SENT= 0 REFUSED= 1`);
6. put both entries back and `restore` again → the same session id comes back
   (`STEP12b_AFTER DERIVED_AFTER= ["kcode", "session_…"] SAME_SESSION= True SENT= 1`).

`VERDICT refused_without_record= True refusal_names_store= True dry_run_refused= True
resumed_with_record= True PASS= True`.

The refusal text a user sees, verbatim from the log:

```
kcode session session_tulip_… has no record in C:\Users\koosh\.kcode\sessions: the store
holds no record for it, so the harness would answer a resume with 'No session found'
```

Two probe defects were fixed to get here, both in the probe and not in the product: the
first run moved only `<id>.json` (Finding 3), and the first verdict check compared the
refusal's `pane_id` (`durabletest4:pt89`) against the transport address (`t89`), so it
reported `False` while the log showed the refusal.

## Validation on the desk (native Windows)

| Check | Command | Result |
|---|---|---|
| unit tests | `cargo test --lib` | `TEST_EXIT=0`, 72 lib tests |
| lints | `cargo clippy --all-targets -- -D warnings` | `CLIPPY_EXIT=0` |
| release build | `hc-build.bat` → `cargo build --release --bin herdr-revive` | `BUILD_EXIT=0` |

## nixos portable suite: 12 failures, identical before and after

`~/bin/nbuild . test --lib` on this tree and on a `git archive 91537be` baseline tree
returned `302 passed; 12 failed; 9 ignored` both times, and the sorted lists of failing
test names `diff` clean (`IDENTICAL_FAILURE_SET`). They are login-shell PATH/platform
tests and `migrate::*` remote/tree tests, i.e. environmental to that node, not caused by
this change. The desk suite is the one that gates this feature.

## Not proven (UNKNOWN)

- **No probe of a real crash before the first write.** Probe 4 empties the store itself.
  A session killed before `kcode` wrote anything at all was not produced on purpose; the
  state is identical from the gate's point of view, but it was not observed end to end.
- **`jcode` on native Windows under the same probe.** Probe 4 used `kcode`. `jcode` was
  only observed indirectly (probe 1: no record a minute in, present later), so the
  refusal path is proven for `kcode` and unproven for `jcode`.
- **Whether `kcode` can rebuild a session from anything outside `~/.kcode/sessions`.**
  The probe emptied that directory only. If the harness has a second recovery source,
  the gate's "no record" and the harness's ability to resume could disagree; nothing was
  measured for that case, and the `.bak` finding shows the harness does keep more than
  one copy in the directory the gate inspects.
- **The nixos probe of the refusal path was not attempted.** `herdr-core`, `jcode` and
  `kcode` availability on that node was not checked, so only the Windows transport is
  covered by probe 4.

## Evidence files

Committed beside this file, so the claims can be re-read without the desk:

| File | What it is |
|---|---|
| `hc-durable.py` | probe 1: falsified the exit-time claim, found `kcode` holds a record while running |
| `hc-durable2.py` | probe 2: found the harness rewrites its own record mid-run |
| `hc-durable3.py` | probe 3: moved only `<id>.json` aside; the restore still resumed, which found the `.bak` |
| `hc-durable4.py` | probe 4: moves every entry for the id aside, asserts `store_empty_for_id`, then proves refusal, then restores |
| `hc-durable4.log` | the passing run of probe 4, verbatim |

The `.bat` launchers that ran them on the desk (`durable4-run.bat` and friends) and the
probe 1 to 3 logs stayed on the desk under `C:\Users\koosh\`; they are launchers for the
scripts above, not evidence of their own. Probe 4's log is committed because it is the
one run whose verdict is a PASS.
