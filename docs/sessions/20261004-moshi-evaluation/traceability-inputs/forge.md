# Forge / HeliosLite traceability inventory

**Scope:** Forge live-control + ACP bridge lane only. Read-only evidence inventory; no source changes or tests performed for this inventory.

## Identity and current handoff

| Item | Evidence | Status |
|---|---|---|
| Repository / PR | [KooshaPari/HeliosLite PR #319](https://github.com/KooshaPari/HeliosLite/pull/319), branch `feat/forge-live-control-acp-20260927` -> `main` | OPEN, draft (queried 2026-10-04) |
| Current PR head | `e3dd32021a938746304abcf1139723e82a23b595` (`fix(lsp): resolve the Windows npm language-server launcher`); local worktree HEAD matched this SHA and was clean when checked | Confirmed |
| Current exact-head CI | GitHub run [37052438732](https://github.com/KooshaPari/HeliosLite/actions/runs/37052438732) and sibling run [37052434237](https://github.com/KooshaPari/HeliosLite/actions/runs/37052434237), both on `e3dd32021a938746304abcf1139723e82a23b595` | CI workflows SKIPPED; do not count as pass |
| Current checks overall | `gh pr checks 319 -R KooshaPari/HeliosLite` showed latest exact-head core CI skipped; older run 36917679347 has `ci / lint` FAILURE and multiple jobs CANCELLED | Not green as a whole; see limits |

## Claims and evidence

| Claim | Evidence refs | Qualification |
|---|---|---|
| The work adds a host-side live-control actor and a separate ACP stdio bridge, with typed events, session/runtime identity separation, replay/resync behavior, and a broker for permission and question responses. | Source at [PR head](https://github.com/KooshaPari/HeliosLite/tree/e3dd32021a938746304abcf1139723e82a23b595); implementation history and architecture notes in `../IMPLEMENTATION-STATUS.md` (Forge sections, especially lines 128-141); original installed-release capability audit in `forgecode-integration.md` (API, TUI `UserInfra`, and limitations sections). | Source existence is established; do not infer an installed/released product. |
| Focused macOS artifact qualification passed at predecessor source `61efe6e0aaadddce4490b9ea521dbd6f40c45c25`. | [Run 36628742112](https://github.com/KooshaPari/HeliosLite/actions/runs/36628742112), exact `headSha` `61efe6e0aaadddce4490b9ea521dbd6f40c45c25`, artifact job [109613910113](https://github.com/KooshaPari/HeliosLite/actions/runs/36628742112/job/109613910113), conclusion SUCCESS. Checkpoint says this covered replay expiry, pending-reply races, real TUI/ACP/permission/reconnect and produced artifact 11061777886, SHA256 `d21713f6b7779babd6425a2c2882dbfcfc2043ee773d18786e420ea75e8806cc`. | **Prior-head evidence**, not current `e3dd320` validation. Generator/artifact details are recorded in `IMPLEMENTATION-STATUS.md` (2026-10-04 resume section). |
| Earlier run evidence included a full review/qualification at commit `2c98568737981d08ce9b792bec49d775ff70635a`. | `IMPLEMENTATION-STATUS.md` line 77 records PR #319 at that SHA, 19 focused tests, workspace build/clippy/tests and strict lint passed; runtime receipt [run 36599288556](https://github.com/KooshaPari/HeliosLite/actions/runs/36599288556), job [109512187951](https://github.com/KooshaPari/HeliosLite/actions/runs/36599288556/job/109512187951). | Historical source; superseded by later commits. |
| Installed CLI baseline was `forge 2.13.21-h.0.2.7`, matching source tag `db571577dd9ea93974fccafc94620ebe279b2ea2`; its `--stream-json` only emitted event type and emptiness, and had no live-session attach/control, ACP server, or externally addressable approval/question API. | `forgecode-integration.md`, sections “Identity and source provenance”, “What the installed CLI supports”, “Permission approvals and follow-up questions”; immutable source links are embedded there. | Audit dated 2026-09-27; describes the installed baseline, not current PR behavior. |

## Evidence limits and unknowns

- Current exact-head CI qualification is **UNKNOWN / not demonstrated**: observed runs 37052438732 and 37052434237 are skipped. Prior passing runs must remain tied to their exact older SHAs.
- Full Windows suite status at current head is **UNKNOWN**. [Checkpoint line 141](../IMPLEMENTATION-STATUS.md#L141) reports the broader Windows TypeScript language-server executable lookup failure; latest head fixes the npm launcher, but no exact-head successful Windows run was found in the checks reviewed.
- Full Linux workspace qualification at current head is **UNKNOWN**. The checkpoint explicitly says full Linux was not claimed.
- Same-live-TUI end-to-end flow, installation/release, and device qualification are **UNKNOWN / not established** by the cited artifact runs.
- No screenshots or recordings were used or are part of this evidence.
