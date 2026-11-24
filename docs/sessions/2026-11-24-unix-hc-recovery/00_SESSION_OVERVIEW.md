# Unix Herdr Core recovery — session overview (2026-11-24T03:5xZ)

The Windows side of the exact-resume gate was committed in `2bf1908`. That commit touched
`src/capture_windows.rs` and `src/session_store.rs` only: the two **Unix** restore paths in
`src/app.rs` still typed a `jcode`/`kcode` resume the harness store could not back. This session
closed that gap and measured it on a real Herdr Core on Linux.

| Claim | State | Evidence |
|---|---|---|
| The Unix restore paths refuse an unbacked resume | **PASS (measured)** | Negative phase below: both panes `skipped`, two stderr warnings naming the store, no agent typed. |
| A backed resume is still typed, with the exact session id | **PASS (measured)** | Positive phase below: saved `session_id` == resumed `--resume` id == the id the harness's own `client_sessions/<pid>` maps to, for `jcode` and `kcode`. |
| The gate is reached on both Unix paths | PASS | `relaunch_pane` (`restore --pane`) and `restore` (whole snapshot) both call `unbacked_resume`; the negative phase exercises the whole-snapshot path, `STEP15` shows the per-pane skip. |
| Whole test suite green on this host | **NO — pre-existing, unrelated** | 42/43 `contracts` pass; `null_output_wrapper_…` and 9 `migrate::remote` tests fail on NixOS for host reasons given below, identically at `HEAD`. |

## Environment

- Host: `nixos` (16 cores / 31 GB), reached from the Mac control surface.
- `herdr-core` 0.1.21 (`herdr-core serve`, private instance), `herdr-revive` built by
  `~/bin/nbuild . build --release --bin herdr-revive` (exit 0).
- `jcode` v1.1.0-dev (`0672d64`), `kcode` v0.93.0-k0.1.0-dev (`398d44f`) from `~/.local/bin`.
- Everything ran against a **private** core: own `XDG_RUNTIME_DIR`, `XDG_CONFIG_HOME`,
  `XDG_STATE_HOME` under `~/hcacc3`, own state dirs, two scratch panes named `hcacc3:pt1/pt2`.
  The operator's live cores and panes were never addressed. No screen was read: every claim below
  comes from a JSON reply or an exit code.

## Commands, and what each settled

```
# isolated core (own runtime/state/config, so no live core is reachable)
XDG_RUNTIME_DIR=/home/kooshapari/hcacc3/run \
XDG_STATE_HOME=/home/kooshapari/hcacc3/state \
XDG_CONFIG_HOME=/home/kooshapari/hcacc3/cfg \
  herdr-core server start --json          # rc 0, core 0.1.21, socket .../hcacc3/run/herdr-core/default.sock

python3 hcacc3-probe.py                    # the probe in this directory; log in nixos-hc-recovery.txt
~/bin/nbuild . test --lib session_store    # exit 0, 26 passed
~/bin/nbuild . test --test contracts       # exit 101, 42 passed / 1 failed (host, see below)
~/bin/nbuild . build --release --bin herdr-revive   # exit 0
```

## Positive phase — a backed resume is typed with the exact id

```
STEP2A_BARE     ids-j typed /home/kooshapari/.local/bin/jcode ; ids-k typed kcode
STEP3A_DERIVE   ids-j fg_pid=1213822 derived=session_deer_1795492149569_4a4fa65ed8a77b97
                ids-k fg_pid=1213967 derived=session_macaque_1795492149757_c48bcf234ac46952
STEP4B_STORE    both ids have a real ~/.jcode/sessions and ~/.kcode/sessions record
STEP5A_RESUME_LAUNCH  jcode --resume session_deer_… ; kcode --resume session_macaque_…
STEP6_RESUMED   both: SAME_AS_A=True PID_CHANGED=True
STEP7b_COMMANDS saved command.session_id == the exact derived id, kind=agent, for both panes
STEP8/10        agents quit, restore rc 0
STEP11_AFTER    ids-j argv=[jcode, --resume, session_deer_…] SAME_SESSION=True
                ids-k argv=[kcode, --resume, session_macaque_…] SAME_SESSION=True
VERDICT_POSITIVE saved=['ids-j','ids-k'] restored=['ids-j','ids-k'] expected=['ids-j','ids-k'] PASS=True
```

The session id is read from the harness's own `client_sessions/<foreground pid>` file, not from the
pane's screen, so "the same session" is a harness fact rather than a text match.

## Negative phase — the gate

The same snapshot (state B, saved while both agents were genuinely live) is restored after the two
session records are renamed away. If the gate is real, nothing is typed.

```
STEP13_SAVE_B       rc 0, both panes saved with their real session_id
STEP14_STORE_MASKED entries_now=[] for both ids
STEP15_NEG_RESTORE  rc 0
STEP15_STDERR  "herdr-revive: warning: pane hcacc3:pt1: jcode session session_deer_… has no record
                in /home/kooshapari/.jcode/sessions: the store holds no record for it, so the
                harness would answer a resume with 'No session found'; not resumed"
               (and the kcode twin for hcacc3:pt2)
STEP15_STDOUT  status=restored, entries=[{pt1,skipped},{pt2,skipped}]
STEP16_NEG_AFTER ids-j fg_name=bash AGENT_TYPED=False ; ids-k fg_name=bash AGENT_TYPED=False
VERDICT_NEGATIVE refused=['ids-j','ids-k'] warnings=2 PASS=True
STEP17_STORE_RESTORED  both records back in place
```

One unbacked pane cannot abort the rest: the journal still reports `restored` with per-pane
`skipped` outcomes, which is the Unix analogue of the Windows `refused` list.

## Pre-existing failures on this host (not caused by this change)

Both were reproduced against a copy of the tree with `src/app.rs` reverted to `HEAD`
(`~/CodeProjects/temp/herdr-revive-hc-base`, `nbuild . test --test contracts` → exit 101,
42 passed / 1 failed, same test), so neither is attributable to the gate:

1. `tests/contracts.rs:54 null_output_wrapper_preserves_literal_arguments_and_checks_original_policy`
   hardcodes `/usr/bin/printf`; NixOS has no `/usr/bin`, so the child never starts
   (`assertion failed: output.status.success()`).
2. Nine `migrate::remote::tests::*` panic in `src/migrate/remote.rs:541` at
   `.find(|path| path.exists()).unwrap()`: the child harness is fed `sh`/`cat` from
   `/usr/bin` or `/bin` only, and neither exists on NixOS.

Both are test-harness portability bugs on the repository's own Linux story, worth a separate
fix (resolve `printf` and `sh`/`cat` through a NixOS-aware list or `PATH`). They are out of scope
here and were deliberately not touched.

## Residual limits of this evidence

- One core version (0.1.21), one distro, two scratch panes. Not a fleet measurement.
- The probe's `kcode` `/quit` did not exit the process on the first try (`EXITED=False`), so the
  probe killed the pid. The store record was already written; the negative phase does not depend
  on that quit path.
- The two probe sessions are real, empty sessions in `~/.jcode/sessions` and `~/.kcode/sessions`
  (plus their `.bak`); they were left in place as evidence rather than deleted.
