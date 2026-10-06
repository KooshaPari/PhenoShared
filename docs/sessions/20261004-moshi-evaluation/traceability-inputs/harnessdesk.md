# HarnessDesk evidence inventory

As of 2026-10-04. Scope: HarnessDesk continuity and adjacent native-client evidence for the Moshi evaluation. This is a read-only evidence inventory, not product acceptance. No repository source was changed and no tests were run for this inventory.

## Change lineage and evidence

| Item | Observed state | Evidence |
|---|---|---|
| Current source | `feat/native-session-browser`, HEAD `223cbaca8e4b73b6fce1da1fb6b07acb2178d59d`; clean worktree observed 2026-10-04. | `git status --short --branch` and `git rev-parse HEAD` in the local HarnessDesk checkout. The implementation status calls the continuity commit `fc32a87` and says receipt `223cbac` was pushed: [IMPLEMENTATION-STATUS.md, lines 261-269](../IMPLEMENTATION-STATUS.md#L261). |
| Synthetic killed-client continuity | PASS at `fc32a8719c42ef140bb33661bd5ce20e46b41911`, hosted run [37063735589](https://github.com/KooshaPari/HarnessDesk/actions/runs/37063735589). A second Swift process restored ordered events `[1,2]`, resumed after cursor 1, retained one connection/session/prompt, did not resend the prompt, and restored passive control. Four checkpoint regressions passed. | [IMPLEMENTATION-STATUS.md, lines 253-268](../IMPLEMENTATION-STATUS.md#L253); [WORKLOG.md](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/WORKLOG.md); [receipt JSON](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/2026-10-02-client-restart.json). The qualification log is synthetic-host evidence, not a real adapter or installed-app witness. |
| Independent review | ACCEPTED for the synthetic continuity source review. | [IMPLEMENTATION-STATUS.md, lines 268-270](../IMPLEMENTATION-STATUS.md#L268). Exact review URL/comment and reviewer commit: **UNKNOWN**. |
| Current Apple build | PASS on merge `223cbaca`, run [37177193053](https://github.com/KooshaPari/HarnessDesk/actions/runs/37177193053); status record says the build was refreshed after cursor changes. | [IMPLEMENTATION-STATUS.md, lines 268-270](../IMPLEMENTATION-STATUS.md#L268). This is build evidence, not native UI or runtime continuity acceptance. |
| Simulator lifecycle | Earlier source `5b9a9d7` passed unsigned install/launch and exact process survival for 15 seconds on iPhone SE 3 / iOS 26.5, run [37054891391](https://github.com/KooshaPari/HarnessDesk/actions/runs/37054891391). | [ACCEPTANCE-MATRIX.md, lines 88-97](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/ACCEPTANCE-MATRIX.md); [simulator receipt](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/2026-10-02-simulator.json). Older source; process survival does not establish current app behavior, visual acceptance, or physical-device support. |

## Remaining acceptance boundary

- A process-kill/restart witness against the actual qualified KCode and Forge adapter artifacts remains open. The synthetic-host GREEN must not be represented as adapter continuity. See [IMPLEMENTATION-STATUS.md, lines 268-275](../IMPLEMENTATION-STATUS.md#L268).
- The October 4 status says the Forge artifact was preserved but its temporary actor harness disappeared; Forge was asked to provide or recreate an isolated fixture generator. The actual KCode/Forge witness result is not recorded in the inspected status evidence: **UNKNOWN / not demonstrated**. See [IMPLEMENTATION-STATUS.md, lines 270-275](../IMPLEMENTATION-STATUS.md#L270).
- Native rendered UI, IME/accessibility, Moshi transcript ingestion and action callbacks, APNs delivery, physical-device signing/install/update/rollback, and coverage qualification remain separate gates. See [IMPLEMENTATION-STATUS.md, lines 257-264](../IMPLEMENTATION-STATUS.md#L257) and the contract rows in [ACCEPTANCE-MATRIX.md, lines 11-22](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/ACCEPTANCE-MATRIX.md#L11).
- Current pull-request number/state and exact current hosted check rollup: **UNKNOWN** from this inventory. The source commit and cited run records are reported above; branch/HEAD alone do not establish PR state.

## Source index

- [Program implementation status](../IMPLEMENTATION-STATUS.md): continuity RED/GREEN, independent review, current build, and adapter witness boundary (especially lines 245-275).
- [2026-10-02-client-restart.json](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/2026-10-02-client-restart.json): primary synthetic restart receipt.
- [2026-10-02-simulator.json](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/2026-10-02-simulator.json): prior simulator process receipt.
- [ACCEPTANCE-MATRIX.md](https://github.com/KooshaPari/HarnessDesk/blob/223cbaca8e4b73b6fce1da1fb6b07acb2178d59d/docs/qualification/ACCEPTANCE-MATRIX.md): product acceptance boundaries; source header states its snapshot is dated 2026-10-01, so newer program status above takes precedence for later results.
