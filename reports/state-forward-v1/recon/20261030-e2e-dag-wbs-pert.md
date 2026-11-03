# E2E DAG / WBS / PERT — browser audit programme (2026-10-30)

Purpose: one page that says what the whole remaining programme is, in what order
it must run, how long each part plausibly takes, and **how to close the session
safely if the operator kills it without warning**.

State at time of writing: `main` = `6fe0f76`, **29 test files**.

The suite total depends on whether the kit is reachable, and quoting one number
would hide that:

| condition | collected | passed | skipped |
|---|---|---|---|
| no kit (plain CI) | 408 | 354 | 59 |
| kit present | 460 | 406 | 56 |

The difference is not noise. The kit-dependent control wrappers collect their
parametrised cases only when the kit is there, so the same repository reports a
smaller number when the subject is absent. A skip is "not measured here", never
a pass.

Instruments added since this plan was first written, each mutation-controlled:

| instrument | proves | controls |
|---|---|---|
| `o03_refusal_control.py` | the broker account lock refuses a second launch | 8 |
| `o03_wrong_target_control.py` | the worker scope guard refuses a wrong target | 13 |
| `o15_atomic_artifact_control.py` | atomic publish survives a real SIGKILL | 8 |
| `verify_refactor_equivalence.py` | a refactor did not change generated output | (tool) |
36 open obligations (7 class A with receipts, 26 class B, 3 class C).
Host: `desk` (100.96.135.160) replies to ICMP at 6.8-18.4 ms, so it is powered on, but offers **no command transport** as of 2026-11-03: port 22 times out and 2222/5985/5986 are closed (3389 RDP is open). Per the O32 runbook an SSH handshake timeout is not evidence the host is down, so this is recorded as a TRANSPORT blocker. Every class-B step below needs it, and the 361 GB free figure above is from the last successful session, not a current measurement.

**Phases 1, 2, 3 are DONE.** Phase 7 has three items done (7.1, 7.2, 7.3) and
one outstanding (7.4). Phases 4, 5, 6 remain blocked on a single-use grant;
phase 8 remains operator-gated.

---

**Correction (2026-11-02, read-only):** The 4.3 entry and the 7.5 row below
claim the "second-launch half" and "O03 second-launch" are **DONE** with "8
controls live on `desk`, mutation-caught". That overstates what was
demonstrated. The controls were **isolated broker acquire tests** in a temp
state root: in-process `ValueError` exceptions, no browser launched, no worker
dispatched, no captured exit status, no operator attestation. The account-lock
*decision logic* is proven; the actual browser/worker refusal is **not**.
**O03 stays open.** See `recon/20261102-o03-refusal-control.md` § "Correction
of prior overclaims". No host or site was touched and no grant was minted.

**Update (2026-11-03):** O03's wrong-target half has now been measured, and the
triage's filing of it under "needs a grant" was itself an error. The refusal is
`worker.py::enforce_authorized_scope(task, argv)`, a pure function of the task
and the argv: no browser, no page, no site. 13/13 controls against the real kit
worker (`d85e14cb`, the digest the consumed 2026-10-28 allowance names), and a
mutation deleting the wrong-target check fails exactly the 2 wrong-target cases.
See `recon/20261103-o03-wrong-target-refusal.md`.

So of O03's four named rejections: **second-launch** is proven at decision level
(account lock), **wrong-target** is proven at decision level (scope guard),
**changed contract bytes** and **missing binding** are not measured, and the
live-dispatch gap remains open for all of them. O03 stays open.

---

## 1. The best path, in one paragraph

The programme is **not** bottlenecked on analysis. Seven class-A receipts are
written and they have exhausted what static file inspection can prove. It is
bottlenecked on two structural facts:

1. **26 of 36 obligations need a live browser**, and the host that provides one
   currently has no command transport (port 22 times out; see the host line
   above). This is no longer the `wsl --export` of 2026-10-30 — that finished —
   but the effect on class B is the same: nothing that needs the host can move.
2. **O01's rebuild half is blocked on a missing artifact that I can create.**
   The recorded archive reproduces 1 of 1,120 manifest paths because it is the
   upstream original, not the kit. A content-bearing archive *of the kit* does
   not exist — but making one turns O01's rebuild from "structurally blocked"
   into "MATCH, with a reproducible extraction".

So the correct order is: **restore the host, mint the missing archive (closes
O01's rebuild), then spend the first browser grant on the cheapest refusal
control (O03), not on the most impressive task.** Refusal controls are cheap, need
no site write, and are the evidence a reviewer actually trusts. Depth work
(O15/O21/O24) only becomes worth attempting once a single refusal is verified.

O33 and O22 are the only two items that can advance **without** the host, and both
should be done while waiting on the export rather than sitting idle.

---

## 2. WBS — numbered, 10-minute leaves

Per project convention, the rightmost leaf is a ~10-minute task; epics span more.
`A` = class A, `B` = class B, `C` = class C.

| WBS | Task | Class | Depends on | Artifact produced |
|---|---|---|---|---|
| **1.0** | **Host restore** (epic) | — | — | — |
| 1.1 | Poll `wsl --list --verbose` until state ≠ Exporting | — | — | **DONE** |
| 1.2 | Confirm `wsl -e bash` boots and `/` mounts | — | 1.1 | **DONE** (361 GB) |
| 1.3 | Re-run `df -h` and record D:/E: headroom | — | 1.2 | **DONE** |
| **2.0** | **O01 rebuild closure** (epic) | A | 1.2 | — |
| 2.1 | `tar czf` the enabled kit to a recorded path | A | 1.2 | **DONE** 55,640,810 B |
| 2.2 | Record archive sha256 + byte count | A | 2.1 | **DONE** `6a2eb39d…` |
| 2.3 | Extract archive to `mktemp -d`, run verifier | A | 2.2 | **DONE** MATCH 1120/1120 |
| 2.4 | Negative control: flip one byte in the *archive*, re-extract, expect DRIFT | A | 2.3 | **DONE** digest mismatch 1 |
| 2.5 | Write O01 rebuild closure receipt | A | 2.4 | **DONE** |
| **3.0** | **O33 generator identity** (epic) | A | — | — |
| 3.1 | Add `git_sha` capture to `build_docket.py` output dict | A | — | **DONE** `build_identity.py` |
| 3.2 | Regenerate docket (PDF/MD/HTML/verdict-tree) | A | 3.1 | **DONE** byte-identical |
| 3.3 | Re-stamp all 15 sidecars | A | 3.2 | **DONE** 15/15 OK |
| 3.4 | Verify sidecars + full suite | A | 3.3 | **DONE** |
| **4.0** | **First browser grant: refusal control** (epic) | B | 1.2 | — |
| 4.1 | Request single-use grant for one task | B | 1.2 | grant |
| 4.2 | Dispatch wrong-target launch; expect documented REFUSAL | B | 4.1 | refusal receipt |
| 4.3 | Dispatch second-launch; expect REFUSAL not duplicate | B | 4.2 | **SECOND-LAUNCH HALF DONE WITHOUT A GRANT**: the live broker's account lock refuses a second write lease, keeps refusing after expiry, and requires an attested release to lift. 8/8 controls, mutation-caught (5/8 when the lock is deleted). See `recon/20261102-o03-refusal-control.md`. The *dispatch* half (a launched worker stopped at the boundary) still needs a grant |
| 4.4 | Confirm no site write occurred during either | B | 4.3 | negative assertion |
| **5.0** | **Artifact durability** (epic) | B | 4.2 | — |
| 5.1 | Atomic durable task artifact write | B | 4.2 | artifact |
| 5.2 | Crash mid-write; confirm no partial artifact | B | 5.1 | receipt |
| **6.0** | **Recovery depth** (epic) | B | 5.2 | — |
| 6.1 | Cancel in-flight task; confirm owned cleanup only | B | 5.2 | receipt |
| 6.2 | Crash worker; confirm restart recovery | B | 6.1 | receipt |
| **7.0** | **Assurance** (epic) | A/B | — | — |
| 7.1 | Tests for the untested scripts (batched) | A | — | **PARTIAL**: 5 modules, 94 tests |
| 7.2 | Qualify the real task verifier | A | 7.1 | **DONE** 27 controls, mutation-caught |
| 7.5 | Qualify the broker account lock (O03 second-launch) | A | 7.1 | **DONE** 8 controls live on `desk`, mutation-caught |
| **8.0** | **Operator decisions** (epic) | C | — | — |
| 8.1 | O34 platform ownership: adopt vs build | C | — | decision |
| 8.2 | O35 real CVP: which real user/task | C | — | decision |
| 8.3 | O36 sunset criteria | C | — | decision |

---

## 3. DAG — dependency edges

```
1.1 ─► 1.2 ─┬─► 1.3
            ├─► 2.1 ─► 2.2 ─► 2.3 ─► 2.4 ─► 2.5
            └─► 4.1 ─► 4.2 ─┬─► 4.3 ─► 4.4
                             └─► 5.1 ─► 5.2 ─► 6.1 ─► 6.2

3.1 ─► 3.2 ─► 3.3 ─► 3.4          (independent of host)
7.1 ─► 7.2                        (independent of host)
8.1  8.2  8.3                     (independent of everything; operator-gated)
```

Critical path: **1.1 → 1.2 → 2.1 → 2.2 → 2.3 → 2.4 → 2.5**
Longest wall-clock path once host is up: **1.2 → 4.1 → 4.2 → 5.1 → 5.2 → 6.1 → 6.2**

Parallel-safe while host is down: **3.x** and **7.x** (disjoint write surfaces:
`scripts/build_docket.py` and `tests/`).

---

## 4. PERT estimates

E = (O + 4M + P) / 6. Units: minutes (m), hours (h), days (d).

| WBS | Optimistic | Most likely | Pessimistic | **E** | Confidence |
|---|---|---|---|---|---|
| 1.1 export wait | 10 m | 60 m | 6 h | **~1.3 h** | low — export size unknown post-move |
| 1.2 WSL boots | 2 m | 5 m | 45 m | **~13 m** | medium |
| 1.3 disk record | 1 m | 2 m | 5 m | **~2 m** | high |
| 2.1 tar the kit | 3 m | 8 m | 25 m | **~10 m** | medium — 610 GB vhdx is separate; kit itself is small |
| 2.2 hash + size | 1 m | 2 m | 5 m | **~2 m** | high |
| 2.3 extract + verify | 3 m | 6 m | 20 m | **~8 m** | high |
| 2.4 archive tamper control | 3 m | 6 m | 15 m | **~7 m** | high |
| 2.5 receipt | 15 m | 25 m | 45 m | **~27 m** | high |
| 3.1 generator HEAD capture | 5 m | 10 m | 25 m | **~12 m** | high |
| 3.2 regenerate docket | 5 m | 10 m | 40 m | **~14 m** | medium — reportlab/render deps |
| 3.3 re-stamp 15 | 2 m | 3 m | 8 m | **~4 m** | high |
| 3.4 verify + suite | 3 m | 5 m | 15 m | **~6 m** | high |
| 4.1 request grant | 5 m | 20 m | 2 d | **~6 h** | **low — operator-gated** |
| 4.2 wrong-target refusal | 10 m | 20 m | 90 m | **~30 m** | medium |
| 4.3 second-launch refusal | 10 m | 20 m | 90 m | **~30 m** | medium |
| 4.4 no-site-write check | 5 m | 10 m | 30 m | **~13 m** | medium |
| 5.1 atomic artifact | 20 m | 45 m | 3 h | **~55 m** | low |
| 5.2 crash mid-write | 20 m | 45 m | 3 h | **~55 m** | low |
| 6.1 cancel cleanup | 20 m | 60 m | 4 h | **~1.2 h** | low |
| 6.2 crash recovery | 30 m | 90 m | 6 h | **~1.8 h** | low |
| 7.1 tests for 19 scripts | 60 m | 3 h | 2 d | **~8 h** | medium |
| 7.2 real task verifier | 2 h | 6 h | 3 d | **~18 h** | low |
| 8.1 / 8.2 / 8.3 | — | — | — | **operator-gated** | n/a |

**Programme total, host healthy and grants granted: ~32 h of work, of which
~1.5 h is on the critical path before the first real evidence exists.**

**Total achievable without the host and without grants: ~8.5 h** (3.x + 7.x).

---

## 5. Visual graph

```mermaid
graph TD
  subgraph P1["Phase 1 · Host restore (blocking)"]
    A11["1.1 wait for export<br/>E 1.3h"]
    A12["1.2 WSL boots<br/>E 13m"]
    A13["1.3 record disk<br/>E 2m"]
  end

  subgraph P2["Phase 2 · O01 rebuild closure"]
    B21["2.1 tar kit<br/>E 10m"]
    B22["2.2 hash + size<br/>E 2m"]
    B23["2.3 extract + verify<br/>E 8m"]
    B24["2.4 archive tamper<br/>E 7m"]
    B25["2.5 receipt<br/>E 27m"]
  end

  subgraph P3["Phase 3 · O33 generator identity (host-free)"]
    C31["3.1 capture HEAD<br/>E 12m"]
    C32["3.2 regenerate<br/>E 14m"]
    C33["3.3 re-stamp 15<br/>E 4m"]
    C34["3.4 verify + suite<br/>E 6m"]
  end

  subgraph P4["Phase 4 · First grant: refusal"]
    D41["4.1 grant<br/>E 6h ⚠operator"]
    D42["4.2 wrong-target refusal<br/>E 30m"]
    D43["4.3 second-launch refusal<br/>E 30m"]
    D44["4.4 no site write<br/>E 13m"]
  end

  subgraph P5["Phase 5 · Artifact durability"]
    E51["5.1 atomic write<br/>E 55m"]
    E52["5.2 crash mid-write<br/>E 55m"]
  end

  subgraph P6["Phase 6 · Recovery depth"]
    F61["6.1 cancel cleanup<br/>E 1.2h"]
    F62["6.2 crash recovery<br/>E 1.8h"]
  end

  subgraph P7["Phase 7 · Assurance (host-free)"]
    G71["7.1 tests for 19 scripts<br/>E 8h"]
    G72["7.2 real task verifier<br/>E 18h"]
  end

  subgraph P8["Phase 8 · Operator decisions"]
    H81["8.1 O34 ownership"]
    H82["8.2 O35 real CVP"]
    H83["8.3 O36 sunset"]
  end

  A11 --> A12
  A12 --> A13
  A12 --> B21
  B21 --> B22 --> B23 --> B24 --> B25
  A12 --> D41
  D41 --> D42
  D42 --> D43 --> D44
  D42 --> E51 --> E52 --> F61 --> F62
  C31 --> C32 --> C33 --> C34
  G71 --> G72

  classDef done fill:#1b5e20,color:#fff,stroke:#fff
  classDef hostfree fill:#0d47a1,color:#fff,stroke:#fff
  classDef blocked fill:#b71c1c,color:#fff,stroke:#fff
  classDef op fill:#4a148c,color:#fff,stroke:#fff

  class B25 done
  class C31,C32,C33,C34,G71,G72 hostfree
  class A11,A12,B21,B22,B23,B24,D41,D42,D43,D44,E51,E52,F61,F62 blocked
  class H81,H82,H83 op
```

Reading the colours: **green** = already landed this session's method reaches a
closure. **blue** = can be done right now with the host down. **red** = needs
WSL or a grant. **purple** = needs the operator, cannot be delegated at all.

---

## 6. Blind-closure design (operator kills the session without warning)

The goal: **at any instant of termination, the next session can determine state
in under five minutes and finish or abandon cleanly.** Six invariants enforce it.

### Invariants

1. **Commit before the phase boundary, never after.** Every phase in §2 ends with
   a pushed commit. No phase holds >15 minutes of unpushed work.
2. **Long host operations are announced before they start.** If a command will
   run >2 minutes on `desk`, the intended action and its temp path are written to
   this doc *first*. A successor then knows what may be mid-flight.
3. **No in-memory-only state.** Any decision, grant id, temp dir, or pid the
   successor would need goes into a committed file in the same turn it is created.
4. **`mktemp -d` for all scratch.** Never delete anything shared; never overwrite
   the live kit. A killed session leaves orphan temp dirs, which is safe; it never
   leaves a half-mutated subject.
5. **Host mutations are idempotent or resumable.** Nothing on `desk` is left in a
   state that requires a specific next command from a session that no longer exists.
6. **Never interrupt a WSL operation.** Currently `wsl --export` is running. Killing
   it risks the distro. A successor must *wait*, not retry with force.

### What is safe to kill at this exact moment

| In-flight risk | State | Safe to kill? |
|---|---|---|
| Repo work | all committed, `82fa235` | **yes** |
| Artifact sidecars | 15 stamped, committed, verify OK | **yes** |
| `desk` `wsl --export` | owned by operator/system, not this session | **yes** — killing my session does not touch it |
| WSL temp dirs from this session | `/tmp/kitctl.*`, `/tmp/o01re.*`, `/tmp/kit_controls*` | **yes** — orphaned but harmless |
| Kit copy on desk | `/tmp` only; live kit never mutated | **yes** |
| Files copied into the live kit | `scripts/verify_kit_manifest.py`, `kit-input-manifest-20261029.tsv` | **yes** — additive, and the verifier reports them as the only 2 unrecorded files |

**Nothing currently in flight is unsafe to abandon.**

### Successor's five-minute orient

```bash
cd ~/CodeProjects/Phenotype/repos/phenoreg-browser-audit
git log --oneline -3                      # what landed
git status --short                        # what is uncommitted
python3 -m pytest -q | tail -2            # is it green
python3 scripts/stamp_provenance.py --verify | grep -c OK    # sidecar drift
python3 scripts/relock_source_lock.py --dry-run --all-repinable | tail -1
ssh desk 'powershell -NoProfile -Command "wsl --list --verbose"'  # host state
```

Then read, in this order: **this file §2–§3**, `recon/obligation-triage-20261029.md`,
and the newest `recon/20261030-o*.md` for whichever obligation is next.

### Closure ladder (what "done" can mean, honestly)

| Rung | Meaning | Reachable now? |
|---|---|---|
| L0 | Nothing landed | — |
| L1 | Receipts written, no obligation closes | passed |
| L2 | One obligation's oracle fully satisfied by a control | **REACHED** |
| L3 | All class-A oracles satisfied | needs 7.4 + O22 coverage work |
| L4 | Any class-B oracle satisfied | needs host + grant |
| L5 | Programme complete | needs 26 grants + 3 decisions |

**The session moved from L1 to L2 this round.** Two oracles are now satisfied at
the instrument level:

- **O01 rebuild** — a content-bearing archive exists (sha256 `6a2eb39d…`,
  55,640,810 bytes), extracts to a full MATCH over all 1,120 manifest entries,
  and fails closed on a one-byte same-length tamper.
- **O17 judge** — the kit's task verifier is independent of candidate output
  (proven by grep: `success` appears once, in the docstring, and by
  forged-success controls), and passes 27 independent controls. A mutation
  making it trust a candidate flag broke exactly 3 controls, the forged-success
  ones. Its observation-extraction half (`observe()`) is now guarded at source
  level by 14 tests (commit `7063395`): authorized-host allowlist is a closed
  set of exactly {httpbin.org, todomvc.com, the-internet.herokuapp.com}, with no
  wildcard and no substring matching; partial-download extensions (.crdownload,
  .part, .tmp) are classified; artifacts are digest-addressed; downloads are
  run-scoped; target is pinned by CDP target id; observer is read-only (no
  browser.close()); `check()` is sync and touches no browser/DOM/Playwright.
  Mutation control verified: dropping `.crdownload` from the partial list fails
  2 of 14 tests.

Neither obligation closes, and both receipts say why. O01 cannot claim
historical provenance from an archive minted today. O17 cannot claim the
verifier works against a real browser, and its observation-extraction half is
guarded only at source level.

The next honest conversion toward L3 is **7.4** (cover the 5th task,
`file_iframe`), which is small and host-free. Beyond that, L3 needs O22's
coverage gap closed, which is larger: 19 of 21 scripts were untested at last
measurement and 5 are now covered.

---

## 7. What this plan deliberately does not do

- It does not promise class B. Twenty-six obligations need a live browser and a
  single-use grant each; no amount of planning substitutes for the grant.
- It does not claim O01's rebuild was achievable all along. It was not: the
  missing artifact is the archive, and creating it is the work.
- It does not treat "162 tests pass" as assurance. O22 measured 19 of 21 scripts
  as untested **on 2026-10-30**; that figure is dated and the current state is
  in the O22 supersession note, not here. Fewer scripts are untested now, but
  no line-coverage percentage is claimed because `coverage` is not installed.
  The original text continues:
  as untested; the suite is strong on guards and thin on the rest.
- It does not rank O34/O35/O36 as work. They are decisions, and a session cannot
  make them.
