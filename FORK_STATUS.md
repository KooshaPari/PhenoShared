# Fork Status — <REDACTED>/no-mistakes

**Last updated:** 2026-09-03 (G3 forensic pass); divergence table re-measured **2026-11-11**
**Authoritative:** see upstream [kunchenguid/no-mistakes](https://github.com/kunchenguid/no-mistakes) for the base project; this repo is the actively-diverged living gate.

## TL;DR

This repo is a **true, deliberately-diverged fork** of `kunchenguid/no-mistakes` (a Go git-review gate / no-mistakes pipeline). It is the **living no-mistakes implementation** — it carries a substantial local evaluation and release toolkit that does not exist upstream. It is not a passive mirror and not a delete candidate.

## Repo identity

| Field | Value |
|---|---|
| Kind | Fork (true — parent `kunchenguid/no-mistakes` alive) |
| Languages | Go (≈7.1 MB of Go source + `.no-mistakes.yaml` governance) |
| Default branch | `main` |
| Remotes | `origin` (our GH fork) · `upstream` (kunchenguid/no-mistakes) · `no-mistakes` (gate's local mirror under `~/.no-mistakes/repos/`) |

## Divergence from upstream (re-measured 2026-11-11)

| Metric | Count |
|---|---|
| **Ours ahead of upstream** | **81 commits** |
| **Upstream ahead of us** (not yet merged) | **482 commits** |
| Merge base (last shared commit) | `7abee5b1` — `chore(main): release 1.44.1 (#625)`, 2026-07-31 |
| Fork tip | `5eff65aa` — 2026-11-07 |
| Upstream tip at measurement | `d3c38fb4` — 2026-11-11 |
| Local branch state | `main` clean, tracking `origin/main` |

**The fork does NOT contain the current upstream release line.** `v1.111.0` is an ancestor of
`upstream/main` but is **not** an ancestor of this fork's `main`. The fork's code is
`v1.44.1` + 81 local commits, i.e. it is missing every upstream change from `v1.45` through
`v1.111` (482 commits, ~3.5 months). A binary built from this repo's `main` is therefore
**older than** an upstream `v1.111.0` build, in addition to carrying the local toolchain.

### Reconcile cost (measured, not estimated)

| Measure | Value |
|---|---|
| Files the fork changed since merge base | 520 (+67,135 / −8,019) |
| Files upstream changed since merge base | 1,340 |
| **Files changed by BOTH** (conflict surface) | **506 — 97% of the fork's diff** |
| Heaviest overlap dirs | `internal/pipeline/steps` (59), `internal/agent` (39), `internal/cli` (29), `internal/eval` (24), `internal/pipeline` (21), `internal/daemon` (20) |

A wholesale rebase/merge onto current upstream is **not** a mechanical sync: essentially the entire
local diff sits on files upstream has also rewritten. Treat full reconciliation as a project with
per-file semantic resolution, not as fork-sync hygiene.

### What the 81 local commits add (the valuable divergence)

- **Local evaluation/review toolkit** — `feat(eval): add local review evaluation toolkit`, score replay findings against human gold, auto-collect a local corpus, pin gold-only holdout, ingest confirmed post-PR misses as false-negative gold.
- **Release automation** — release-please driven, **1.45 → 1.54** (release tooling, semantic-main reconciliation, generated-state preservation).
- **CI / security hardening** — restore security + protection gates, split Windows test legs, bind CI platform matrix to runner selection, require complete runner expressions, workflow-for-release-please (avoid protected-check deadlock).
- **SonarCloud hygiene** — extract duplicated string-literal constants (internal/config, internal/git) to clear SonarCloud duplicate-literal findings; tests pass, lint clean.
- **Daemon/eviting fixes** — reap lingering run-worktree processes, publish evidence to an orphan branch, build-identity on run records, move test evidence out of system temp.
- **Docs** — Operations + Demo quadrants, on-device demo, vision statement update, AI-slop badges.

## Syncing posture

- `upstream/main` is tracked at `refs/remotes/upstream/main`.
- **482** upstream commits are not yet in our `main` (was 137 when this doc was written). They span
  `v1.45` → `v1.111`. A merge touches 506 files that our own 81 commits also changed.
- Do **not** blindly force-push `main`; keep the local eval/release divergence until a deliberate reconciliation.
- Preferred sync shape, given the 97% conflict surface: **port selected local features onto current
  upstream** (new branch off `upstream/main`, cherry-pick only what is needed) rather than replaying
  all 81 local commits onto 482 upstream ones. Whichever shape is chosen, it is a project with
  per-file semantic review, not a one-command sync.

## Build verification (2026-11-11)

| Check | Result |
|---|---|
| `go build ./cmd/no-mistakes` at `5eff65aa` | **PASS** (go1.25.0 darwin/arm64) |
| Binary version stamp | `v1.44.2-0.20261108071446-5eff65aa0ad2` |
| Installed binary on this host | `no-mistakes v1.111.0 (13b991e)` — an **upstream** build, not this fork |

Because the installed binary is upstream `v1.111.0` and this fork's code is `v1.44.1`-based,
**installing a fork build today would be a downgrade.** Do not replace `~/.local/bin/no-mistakes`
with a build of `main` until the fork is reconciled onto the current upstream release line.

## Config note: `health_timeout` is not a field

`health_timeout` appears in `~/.no-mistakes/config.yaml` as a commented-out line. It is **not** part
of the config schema: `internal/config/config.go` decodes with `dec.KnownFields(true)`, so an unknown
key is rejected outright. The accepted timeout keys are `ci_timeout`, `daemon_connect_timeout`,
`branch_sync_remote_timeout`, `gate_reconcile_timeout`, `babysit_timeout`, `agent_timeout`,
`review_agent_timeout`, `test_agent_timeout`, and `agent_working_timeout`. The agent health probe
uses `defaultHealthTimeout = 60s` in `internal/agent/server.go`, a compile-time constant with no
config knob. Leaving the line commented out is correct; nothing is broken by it.

## Provenance

Fork created from `kunchenguid/no-mistakes`. The divergence is intentional and governed by the no-mistakes gate itself (this repo runs `no-mistakes` review on its own PRs). See `README.md` and the gate config under `.no-mistakes.yaml`.

## Contact

For questions, open an issue or contact via the <REDACTED> org.
