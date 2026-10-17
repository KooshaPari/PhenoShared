# Evidence and source record

## Source

Primary source: `/Users/kooshapari/.loop/projects/wbs2-browser-review/FULL-STATE-AND-FORWARD-PATH-20261016.md`, snapshot 2026-10-16. This bundle preserves its findings and caveats. It does not silently refresh its historical state.

## Runtime update boundary

The source records a replacement attach-only allowance authorized at `2026-10-16T23:42:13Z` and labels its outcome PENDING as of the 2026-10-16 snapshot. The later controller attempt consumed that allowance while making zero actual CLI invocations. A separate corrected-candidate allowance was subsequently granted and consumed by exactly one CLI dispatch, which failed executable discovery after setup proof. This later evidence supersedes the old PENDING status; it does not erase the historical attempt's UNKNOWN provenance or authorize another invocation.

The current known preflight state at bundle preparation is systemd-degraded; pinned hashes match. The reserved grant `2026-10-17T02:50:49Z` is reported unconsumed. Do not infer attach, navigation, site-task, or acceptance success from those facts. This paragraph is a contemporaneous pending-state note and must be replaced/superseded only from owner-provided final runtime evidence.

## Source hashes

Hashes cover the original report and the six Markdown files in this bundle. `SHA256SUMS.txt` is generated after content is final. The PDF is checked separately for page count, extractable text, and metadata.

## Evidence facts carried into this set

- The 2026-10-16 report recorded the replacement attach invocation authorized at `2026-10-16T23:42:13Z` as PENDING at its snapshot time. The controller attempt at approximately 00:35 on 2026-10-17 was subsequently treated as consuming that replacement allowance. Its actual CLI invocation count was 0; there is no CLI return code. The controller failed before Chrome launch in UUID-helper integration, and cleanup was confirmed. Do not describe this as a CLI exit 0 or as a Chromium trial.
- Candidate source SHA256 `e163ac8c9b03b1240d910bd74b7a912891083dad138554d0b04abd63d8111a22` was deployed and verified. The one reserved grant at `2026-10-17T02:50:49Z` was consumed at `2026-10-17T04:48:11.960309Z`; controller PID `646561` dispatched once.
- Setup proof recorded isolated `about:blank` Chromium and worker processes sharing the managed cgroup, with memory and renderer-sandbox checks. The single explicit-CDP `agent-browser` CLI dispatch returned 1 because Chrome was not found under isolated `HOME` and executable discovery suggested `--executable-path`. Binding was null and outcome `passed` was false. Cleanup was confirmed; there was no retry, navigation, or capture.
- The current result is failed attach qualification despite positive setup/containment proof. It does not establish site-task or platform success. Historical attach provenance remains UNKNOWN. A retry requires a new explicit allowance.
- Evidence bundle: `/Users/kooshapari/Downloads/browser-replacement-attach-candidate-20261017-0405-d2491f5d/`. Key records: `reservation.json`, `dispatch.json`, `deploy-verified.json`, `remote-files/setup-proof.json`, `remote-files/exact-attach-argv.json`, `remote-files/outcome.json`, `remote-files/cleanup.json`.
- Historical attach provenance remains UNKNOWN. Earlier exact-thread local evidence supports no observed dispatch but cannot prove that none occurred.
- The 2026-10-16 report records a prior trial at 0/1 strict/UI attach result with cleanup confirmed and memory unqualified due to a missing terminal sample. That trial is not the corrected pending trial.
- Screenshots and recordings are prohibited. Visual/browser outcomes that lack allowed process-scoped or file evidence remain unsupported or unqualified.
- Counts of heartbeat launches, failed runs, successful exit ticks, and backoff entries have distinct event meanings; they are not an additive trial denominator or product progress metric.

## Source references

The original report contains the detailed evidence pointers and caveats, including the preserved diagnostic JSON, stop-race fixture record, prior trial result JSON, and source archive/runbook locations. It should be read alongside this set when detailed provenance is needed. No generated artifact here upgrades a historical or planned result into runtime acceptance.

