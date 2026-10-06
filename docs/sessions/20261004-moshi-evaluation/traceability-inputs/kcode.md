# KCode evidence inventory

As-of: 2026-10-04. Scope: KCode repository PR8 and PR10 evidence relevant to the Moshi/HarnessDesk adapter path. This is an evidence inventory, not a merge or release approval. No repository source was modified and no tests were run for this inventory.

## Change lineage and live PR state

| Item | Observed state | Evidence |
|---|---|---|
| PR8, `fix(openrouter): stop double-polling dead unfold after EOF (panic) + CI/lefthook coverage + herdr plugin manifest` | Open, non-draft, head `681e99edcd95fa75b7813b0c800f6e8fde14d277`, base `master`, branch `feature/herdr-plugin-manifest`. | [PR8](https://github.com/KooshaPari/KCode/pull/8); read-only `gh pr view 8 --repo KooshaPari/KCode` on 2026-10-04. |
| PR10, `feat(acp): discover sessions and broker remote interactions` | Open, draft, head `09680ac232218b222ab6334f6128ffd88a4ccbdc`, base `feature/herdr-plugin-manifest`, branch `codex/acp-native-remote`. | [PR10](https://github.com/KooshaPari/KCode/pull/10); read-only `gh pr view 10 --repo KooshaPari/KCode` on 2026-10-04. |
| PR10 ancestry | Stacked on PR8's feature branch; PR10 has not been merged. The current PR8 base is `master`; both PRs remain open. | PR8/PR10 base/head refs above. Earlier chronological notes that both were stacked/open are in [IMPLEMENTATION-STATUS.md](../IMPLEMENTATION-STATUS.md#L210) and [#230](../IMPLEMENTATION-STATUS.md#L230); the live PR metadata is the current state authority. |

## Verification evidence

| Candidate | Reported exact-source checks | Primary trace |
|---|---|---|
| PR8 `681e99edc` | Ubuntu 24.04.5: 80 tests plus CLI check, 7m34s. macOS: 80 tests plus CLI check, 12m53s. | [Run 36925822304](https://github.com/KooshaPari/KCode/actions/runs/36925822304) (PR8 review/correction workflow). The dated status record attributes both platform results to this exact head: [IMPLEMENTATION-STATUS.md, lines 201 and 210](../IMPLEMENTATION-STATUS.md#L201). |
| PR10 `09680ac23` | Ubuntu: 57 tests plus 8 real-daemon lifetime checks, 10m34s. macOS: 56 tests plus 8 real-daemon lifetime checks, 10m49s. The macOS workflow also uploaded artifact `11194547124`, SHA-256 `10ed974db025f387229af0cdc4591163eead63a5c05ffca2fff4c8ccdb6b2222`. | [Run 36925912393](https://github.com/KooshaPari/KCode/actions/runs/36925912393) (`ACP source and tests`, Ubuntu/macOS jobs). Exact-head/source-tree and test summary: [IMPLEMENTATION-STATUS.md, lines 195, 201, and 210](../IMPLEMENTATION-STATUS.md#L195). |
| Current PR checks | PR8's live check rollup includes successful Ubuntu/macOS `correction` jobs at run 36925822304, plus linked-issue and scanners. PR10's live rollup includes successful Ubuntu/macOS ACP jobs at run 36925912393, linked issue, and scanners. | Live read-only PR check rollups from `gh pr view` on 2026-10-04; links above. Historical broad workflow jobs were cancelled and are not represented as passes. |

## Review and runtime boundary

- Independent Forge cross-review of the current PR8/PR10 source was recorded as accepted in [IMPLEMENTATION-STATUS.md, lines 201 and 210](../IMPLEMENTATION-STATUS.md#L201). The exact review artifact/comment URL and reviewer commit were not present in the available program evidence: **UNKNOWN**.
- A KCode fixture and real-daemon lifetime checks are reported above. These do not establish HarnessDesk process-kill/restart continuity against the live KCode adapter. The latest program checkpoint explicitly says that real KCode/Forge process-kill/reconnect witnesses remain open: [IMPLEMENTATION-STATUS.md, lines 262-270](../IMPLEMENTATION-STATUS.md#L262).
- MoshiHook 0.4.13 temporary-config probing confirmed lifecycle-hook key/command-string compatibility with KCode but found no `pre_tool` gate. It did not invoke Jcode, a daemon, account, or live session and does not prove transcript/Chat View integration or protected action callbacks: [IMPLEMENTATION-STATUS.md, lines 229 and 235](../IMPLEMENTATION-STATUS.md#L229).
- Neither PR is merged. No KCode install/release or production use is claimed. CI timing metadata reported zero billable milliseconds; actual monetary charge is **UNKNOWN** ([IMPLEMENTATION-STATUS.md, lines 195 and 210](../IMPLEMENTATION-STATUS.md#L195)).

## Open evidence gaps

1. Attach an independently reviewable, exact-head review URL/result and establish whether review covered both PR heads.
2. Run HarnessDesk's current-app killed-client/restart model witness against the exact qualified KCode artifact; record adapter/session identity, cursor/event ordering, duplicate/resend behavior, and passive-control state.
3. Verify Moshi transcript/Chat View parsing and real action callbacks separately; hook configuration compatibility is insufficient.
4. Preserve the distinction between source tests, daemon lifetime checks, app integration, installation, and user-session/release qualification.

## Source index

- [Program implementation status](../IMPLEMENTATION-STATUS.md): chronology and exact test summaries, especially lines 188-213 and 229-235.
- [Resume checkpoint](../RESUME-CHECKPOINT.md#L30): KCode repository/worktree/PR ownership and earlier implementation background; this older checkpoint is not the authority for today's PR state.
- [PR8](https://github.com/KooshaPari/KCode/pull/8), [PR10](https://github.com/KooshaPari/KCode/pull/10), and [PR10 ACP run](https://github.com/KooshaPari/KCode/actions/runs/36925912393).
