# Browser/computer-use: full state and forward path

Snapshot: 2026-10-16. This is a reviewable project plan, not authorization for extra attempts, sites, accounts, production changes, or platform expansion. Source archives remain preserved. No adopted source repository, maintained fork, selected platform architecture, or release acceptance has been established in this review.

## What the project is intended to deliver

The original goal is a valuable local alternative to paid managed browser/computer use: isolated human-grade browser and native execution; reusable authentication and user separation; saved verified artifacts; invisible/headless operation; profile fork/duplicate/multiplex; learned traversal that reduces model calls; low total memory and safe concurrency. Research widened to browser agents, retrieval engines, desktop/mobile lineage, workflow learning, and build-versus-adopt alternatives. Cost exhaustion motivated local operation, but does not establish local product fitness.

The continuation ZIP is a research/qualification handoff with a prototype runner and broker. It is not a usable secure platform or measured top-three recommendation. The current heartbeat owns a much narrower interrupted WBS2 attach-only diagnostic. Completing that diagnostic would not complete the original project.

The supplied plan names agent-browser + Chromium, Browser Use + Chromium, and self-hosted Skyvern as finalists to qualify. This is a shortlist, not an evidence-ranked result. PhenoShared is a reuse/placement lead; KDesktopVirt/Kvirtual desktop, kmobile and Eidolon are lineage leads requiring current inspection. No new third product repo is implied.

## Evidence boundaries and current usability

| Layer | What exists | What it establishes | What it does not establish |
|---|---|---|---|
| Authored | Requirements, work breakdown, candidate research, ranking contract, benchmark/fault design | A continuation plan | Runtime capability or adoption |
| Synthetic/local | Three original Python tests using mock workers; profile copy, writer exclusion, fencing/expiry, artifact digest controls | Narrow prototype invariants under test | Browser reliability, encrypted auth, enforced IAM or remote effect safety |
| Local qualification | Version/pin metadata and repeated preserved failed browser diagnostic bundles | Inspectable errors and provenance | Functional site task or qualified resource ranking |
| Remote historical | Fedora uid 1000 transport, repaired user systemd; named managed diagnostic cgroup with 128 MiB limit and inactive cleanup | Diagnostic containment worked for that named run | Current browser worker freshness or capacity |
| Runtime attach | Interrupted attempt provenance UNKNOWN | Must preserve one-attempt cap | Another attempt being unused |
| User acceptance | No verified end-to-end operator task/feedback in reviewed scope | Acceptance remains open | Valuable usable CVP/MVP |

The kit can presently support offline inspection, synthetic validation, scope authoring and evidence review. Routine authenticated operation, autonomous candidate comparison, secure multi-user use, workflow reuse and broad desktop use remain unfinished. Deterministic CLI command execution is not an autonomous-agent ranking: intelligence, model budget, repair, verification and operator interventions must be measured separately.

## Current corrected attach-only diagnostic (2026-10-17)

The later owner-provided runtime evidence supersedes the 2026-10-16 report's PENDING label for the replacement allowance. Candidate source hash `e163ac8c9b03b1240d910bd74b7a912891083dad138554d0b04abd63d8111a22` was deployed with hash verification. The reserved allowance granted at `2026-10-17T02:50:49Z` was consumed at `2026-10-17T04:48:11.960309Z`; the controller dispatched once (PID 646561).

Setup proof recorded an isolated `about:blank` Chromium process and worker under the same managed systemd cgroup, with the sandbox and memory guard evidence present. The agent-browser CLI was then dispatched exactly once and returned 1: it reported Chrome not found under the isolated `HOME` cache and suggested `--executable-path`. The explicit-CDP request therefore did not establish a browser binding (`binding: null`); the trial outcome was `passed: false`. Cleanup was confirmed, with no retry, navigation, or capture. This is a failed attach qualification with positive setup/containment evidence, not a successful browser attach.

The next technical diagnosis is the executable-discovery path for agent-browser in the isolated environment. The consumed one-invocation allowance authorizes no retry; any further live attach requires a new explicit allowance. The historical prior attempt remains UNKNOWN, and this diagnostic does not establish site-task, user-acceptance, or platform success. Evidence bundle: `/Users/kooshapari/Downloads/browser-replacement-attach-candidate-20261017-0405-d2491f5d/` (`reservation.json`, `dispatch.json`, `deploy-verified.json`, `remote-files/setup-proof.json`, `remote-files/exact-attach-argv.json`, `remote-files/outcome.json`, `remote-files/cleanup.json`).

## Prior diagnostic and heartbeat snapshot (2026-10-16)

A fail-closed attach preflight is correct behavior under an unknown attempt allowance, not itself an implementation defect. The unverified provenance and stale/redundant management conclusions are separate problems.

Historical containment source: `logs/containment-check-20261015-2334.json`: named transient worker matched its systemd ControlGroup; MemoryMax 134217728; cleanup inactive/dead, MainPID 0. Outer SSH exit 1 followed a trailing shell-formatting error. The malformed literal WORKER_PID does not erase independent cgroup identity evidence. An SSH shell in `/non-systemd` does not invalidate the managed worker's proof. Current freshness must still be verified before browser work.

Management correction: `logs/management-evidence-correction-20261016.json` reconciled that distinction and removed a stale route task without a new remote/browser action. Stop serialization protects terminal state against an active tick finishing: request persisted, scheduling disabled, nonblocking lock, active tick consumes request before another dispatch. Fixture evidence is `logs/stop-race-fixture-verification-20261016.json`: three behavioral fixtures plus Python syntax, four entries total. The contention fixture also verifies next-tick no-dispatch; counting those separately caused the earlier five-fixture verbal claim. No rerun is needed for a nonexistent missing fixture. Synthetic stop checks are not a live production-stop test.

Snapshot read in this documentation pass: `state.json` status blocked_backoff, attach UNKNOWN, last_tick 2026-10-16T16:16:31-07:00; last_finished 15:46:13-07:00, exit 124 and last_log 20261016-153707.log. These fields refer to different lifecycle events; neither proves current child completion. Historical ledger/log churn contains repeated timeout/transport/quoting work and recurrent failure to retain verified containment. A running ten-minute scheduler proves cadence, not project advancement.

The scheduler interval is 600 seconds while logged in, no sleeping-Mac wake; tick child cap 540 seconds and bounded failure backoff up to 1h; lock prevents overlap. Terminal completion requires verified_complete and terminal evidence. Explicit stop/sunset requires instruction reference; repeated blockers do not imply sunset.

## Durable local handoff

Read `README.md`, `state.json`, `prompt.md`, `ledger.jsonl` and `logs/` in this directory. Original source archive: `/Users/kooshapari/Downloads/browser-computer-use-continuation.zip`. Use its `START-HERE.md`, `HANDOFF.md`, `docs/LOCAL-RUNBOOK.md` and `tools/verify_bundle.py` after source inspection. Do not execute `original-artifacts/historical-build_kit.py`; it hardcodes the original workspace and can overwrite newer work. Use the public-suite runbook and plan mode for the superseding scope; execution remains subject to the current diagnostic allowance.

```sh
cat ~/.loop/projects/wbs2-browser-review/state.json
launchctl print gui/$(id -u)/com.kooshapari.wbs2-browser-review-heartbeat
~/.loop/projects/wbs2-browser-review/stop.sh
```

The last command stops only this heartbeat; it was not invoked by this documentation audit. An existing bounded child may finish; stop is not an immediate browser cancellation guarantee. Preserve private credentials/profile state outside portable artifacts, include sanitized evidence and hashes, and keep release/runtime/user acceptance distinct.
