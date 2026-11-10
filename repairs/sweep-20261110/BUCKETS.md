# Estate deletion sweep — buckets (2026-11-10, worker `estate-delete`)
Source of truth: `/Users/kooshapari/CodeProjects/host-ops/reports/estate-matrix-state.json` (211 repos with status COMPLETED or BLOCKED).
Protected (never touched): 58 coordinator-protected repos + the 46-repo node-B clone portfolio.
Candidates after protection: 139
**DELETE: 74** (of which 57 were already archived on GitHub; 17 required `gh repo archive` first)
**ARCHIVE-FIRST: 17** (the subset of DELETE that was not yet archived; archived then deleted)
**KEEP: 65** (fails G1/G2 — holds work preserved nowhere else)

## DELETE
| repo | archived | branches | head tree | preserved by |
|---|---|---|---|---|
| `.audit-run-v37` | True | 2 | `f3eac16d3ff3` | bundle `repairs/bundles/.audit-run-v37.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `.build` | True | 1 | `e2cb1a11508a` | bundle `repairs/bundles/.build.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `.claude` | True | 1 | `07ddec957382` | bundle `repairs/bundles/.claude.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `.dot-prefix-test-x` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `.local` | True | 1 | `fe0e1a95e1c3` | bundle `repairs/bundles/.local.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `.manifest-prototype` | True | 1 | `ccdac91f0a08` | bundle `repairs/bundles/.manifest-prototype.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `.test-dot-prefix` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `.worktrees` | True | 1 | `9e02d22bad55` | bundle `repairs/bundles/.worktrees.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `2zig` | False | 1 | `4b825dc642cb` | bundle `repairs/bundles/2zig.bundle` (clone-verified) + blob-for-blob in live PhenoShared |
| `Archives-phenotype-duplicates-20260329-phenotype-contracts` | True | 1 | `4643beeb7646` | bundle `repairs/bundles/Archives-phenotype-duplicates-20260329-phenotype-contracts.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `Eidolon-archive` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `Eventra-archive-20261106` | False | 3 | `f0d58c857790` | bundle `repairs/bundles/Eventra-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `Eventra-rb-archive-20261106` | False | 3 | `f0d58c857790` | bundle `repairs/bundles/Eventra-rb-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `OmniRoute-superroot-recovery` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `PhenoFastMCP-archive-20261106` | False | 8 | `3ba7732dccd3` | bundle `repairs/bundles/PhenoFastMCP-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `PhenoPlugins` | False | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `PhenoVCS-archive-20261106` | False | 3 | `4726781093b5` | bundle `repairs/bundles/PhenoVCS-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `Pine-archive-20261106` | False | 5 | `72d389b9aee9` | bundle `repairs/bundles/Pine-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `PlayCua` | False | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `Quillr-archive-20261106` | False | 9 | `c0f2e15dd8a9` | bundle `repairs/bundles/Quillr-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `Stashly-archive-20261106-exact` | False | 3 | `fd11211fc523` | bundle `repairs/bundles/Stashly-archive-20261106-exact.bundle` (clone-verified, every branch tree identical) |
| `Tracera-electrobun-recovery-20260715` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `Tracera-jwks-runtime-recovery-20260715` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `Tracera-jwt-contract-recovery-wt` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `Tracera-recovery-20260713` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `Tracera-workos-hostname-reconcile-20260715` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `_archive` | True | 1 | `e004000345c3` | bundle `repairs/bundles/_archive.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `_session_preserved` | True | 1 | `c084444c284a` | bundle `repairs/bundles/_session_preserved.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `agent-platform` | True | 6 | `4b825dc642cb` | bundle `repairs/bundles/agent-platform.bundle` (clone-verified) + blob-for-blob in live PhenoShared |
| `airlock-v2-smoke-test-15055` | False | 2 | `853694aae881` | bundle `repairs/bundles/airlock-v2-smoke-test-15055.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `airlock-v2-smoke-test-90007` | False | 2 | `853694aae881` | bundle `repairs/bundles/airlock-v2-smoke-test-90007.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `backend` | True | 1 | `7bc5bb257808` | bundle `repairs/bundles/backend.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `bench-results` | True | 1 | `bd4a30dbb476` | bundle `repairs/bundles/bench-results.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `coverage` | True | 1 | `17dc343cb7f3` | bundle `repairs/bundles/coverage.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `crates` | True | 1 | `e396190c264a` | bundle `repairs/bundles/crates.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `curated-traces` | True | 1 | `c91739bff058` | bundle `repairs/bundles/curated-traces.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `dist` | True | 1 | `a3aa31f239a5` | bundle `repairs/bundles/dist.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `go` | True | 1 | `93a12c5c3dbb` | bundle `repairs/bundles/go.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `grapheon-bindings` | True | 1 | `5c8037c7fc0c` | bundle `repairs/bundles/grapheon-bindings.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `kernels` | True | 1 | `731b69f5e864` | bundle `repairs/bundles/kernels.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `logs` | True | 1 | `37d10b8e2a14` | bundle `repairs/bundles/logs.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `omniroute-rs` | True | 1 | `3bf5a8b198d8` | bundle `repairs/bundles/omniroute-rs.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `omniroute-rt` | True | 1 | `abf3ebb99f16` | bundle `repairs/bundles/omniroute-rt.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `omniroute-wtrees` | True | 1 | `7e6bbb4500cb` | bundle `repairs/bundles/omniroute-wtrees.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `phenoDesign-visual-production-v2` | True | 1 | `c6b83cc4f32e` | bundle `repairs/bundles/phenoDesign-visual-production-v2.bundle` (clone-verified) + blob-for-blob in live PhenoShared |
| `phenotype-cvp-audit-2026-09-14` | True | 1 | `6fc22ccffb28` | bundle `repairs/bundles/phenotype-cvp-audit-2026-09-14.bundle` (clone-verified) + blob-for-blob in live PhenoShared |
| `phenotype-hub` | False | 1 | `3827674c8a5e` | bundle `repairs/bundles/phenotype-hub.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `phenotype-landing-archive-20261106` | False | 3 | `16bc57b9ec33` | bundle `repairs/bundles/phenotype-landing-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `phenotype-landing-rb-archive-20261106` | False | 3 | `16bc57b9ec33` | bundle `repairs/bundles/phenotype-landing-rb-archive-20261106.bundle` (clone-verified, every branch tree identical) |
| `phenotype-org-audits-wtrees` | True | 1 | `a2f03537db9e` | bundle `repairs/bundles/phenotype-org-audits-wtrees.bundle` (clone-verified) + blob-for-blob in live PhenoShared |
| `planify-wt-archive` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `scripts` | True | 1 | `120ab0cd2b3f` | bundle `repairs/bundles/scripts.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `sessions` | True | 1 | `4724adaa6c77` | bundle `repairs/bundles/sessions.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `test-dot-prefix` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `test-novars` | False | 1 | `b978afeaf74c` | bundle `repairs/bundles/test-novars.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `test-plain-aaa1` | True | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `work` | True | 1 | `3c879774da51` | bundle `repairs/bundles/work.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `worktrees` | True | 1 | `aff03ad56544` | bundle `repairs/bundles/worktrees.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-PhenoProject` | True | 1 | `d6d22ba9938e` | bundle `repairs/bundles/zz-archive-PhenoProject.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-Planify2` | True | 3 | `a2f03537db9e` | bundle `repairs/bundles/zz-archive-Planify2.bundle` (clone-verified) + blob-for-blob in live PhenoShared |
| `zz-archive-StealthStartup` | True | 1 | `31374f08e790` | bundle `repairs/bundles/zz-archive-StealthStartup.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-_phenofleet-decisions` | True | 1 | `7f967e143236` | bundle `repairs/bundles/zz-archive-_phenofleet-decisions.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-catalog-2026-07` | False | 0 | `NONE` | EMPTY (0 commits, 0 bytes) |
| `zz-archive-heliosBench` | True | 1 | `78c6ac17d2c9` | bundle `repairs/bundles/zz-archive-heliosBench.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-netweave-final2-test22-uncommitted-2026-07-17` | True | 1 | `4c2a53d970b7` | bundle `repairs/bundles/zz-archive-netweave-final2-test22-uncommitted-2026-07-17.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-nexus` | True | 1 | `e5fba8d150ed` | bundle `repairs/bundles/zz-archive-nexus.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-omniroute-wtrees` | True | 1 | `9ad91cef99f5` | bundle `repairs/bundles/zz-archive-omniroute-wtrees.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-pheno-agents-md` | True | 1 | `ec4b41d3c163` | bundle `repairs/bundles/zz-archive-pheno-agents-md.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-pheno-errors` | True | 1 | `0a7ee4190772` | bundle `repairs/bundles/zz-archive-pheno-errors.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-pheno-otel` | True | 1 | `804d34961e85` | bundle `repairs/bundles/zz-archive-pheno-otel.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-pheno-research` | True | 1 | `96933a78c2d7` | bundle `repairs/bundles/zz-archive-pheno-research.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-phenotype-org-audits-wtrees` | True | 1 | `494feb461ceb` | bundle `repairs/bundles/zz-archive-phenotype-org-audits-wtrees.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-archive-zig` | True | 1 | `ee5c8bcce061` | bundle `repairs/bundles/zz-archive-zig.bundle` (clone-verified) + boilerplate-only delta vs PhenoShared |
| `zz-zz-agentcheck-agent-user-status` | True | 34 | `4b825dc642cb` | bundle `repairs/bundles/zz-zz-agentcheck-agent-user-status.bundle` (clone-verified) + blob-for-blob in live PhenoShared |

## ARCHIVE-FIRST (subset of DELETE — archived on GitHub immediately before deletion)

- `2zig`
- `Eventra-archive-20261106`
- `Eventra-rb-archive-20261106`
- `PhenoFastMCP-archive-20261106`
- `PhenoPlugins`
- `PhenoVCS-archive-20261106`
- `Pine-archive-20261106`
- `PlayCua`
- `Quillr-archive-20261106`
- `Stashly-archive-20261106-exact`
- `airlock-v2-smoke-test-15055`
- `airlock-v2-smoke-test-90007`
- `phenotype-hub`
- `phenotype-landing-archive-20261106`
- `phenotype-landing-rb-archive-20261106`
- `test-novars`
- `zz-archive-catalog-2026-07`

## KEEP — unique work held, preserved nowhere else

### `.team-status`
- archived: True   branches: 2   default-branch commits: 6   disk: 11 KB
- branches: `audit/ownership-20260722-team-status` (b981ae133d), `main` (3fe9d8560f)
- unique content not present in PhenoShared: 6 file-blob(s) across the branches above

### `AgilePlus-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 104   disk: 10400 KB
- branches: `main` (699f61aa3b), `pr-1065` (2c37b86ed9), `work-1065` (1b98ddef34)
- unique content not present in PhenoShared: 2789 file-blob(s) across the branches above

### `Melosviz-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 100   disk: 9448 KB
- branches: `main` (7a2f9db03d), `pr-237` (31a0a5d28d), `work-237` (31a0a5d28d)
- unique content not present in PhenoShared: 1662 file-blob(s) across the branches above

### `PhenoAI`
- archived: True   branches: 48   default-branch commits: 169   disk: 22221 KB
- branches: `absorb-playcua` (67d3e79ad3), `audit/ownership-20260722-phenoAI` (1c665a19df), `dependabot/go_modules/crates/argis-extensions/go_modules-f035a21a97` (4a5b7c0e96), `hygiene/preserved-changes` (6ad007961d), `main` (6ac0828347), `sources/agent-platform/chore/async-trait-2026-06-08` (386f1630ac), `sources/agent-platform/chore/dependabot-2026-06-08` (e6bd7d1751), `sources/agent-platform/chore/v16-cycle6-L7-subsystems-2026-06-21` (811857d7c5), `sources/agent-platform/feat/codex-cli-adapter-2026-06-18` (572e71ae59), `sources/agent-platform/feat/modal-adapters-2026-06-18` (ad17d6f6ab), `sources/agent-platform/main` (48853e7d1c), `wip/2026-06-18-phenoAI-l7-001-propagation` (a302c3bd2c), `wip/2026-07-16-0029-auto` (a80cd4abeb), `wip/20260731T0414-18c744a8031924e8` (751a8e77f8), `wip/20260805T0759-18c8d9d3cd3b3510` (d4a689cf2b), `wip/20260805T0800-18c8d9e0b14b4720` (8c2d3118ba), `wip/20260805T0802-18c8d9fd1bb34768` (bda28228d4), `wip/20260805T0803-18c8da0c16127dd8` (dd0f001112), `wip/20260805T0823-18c8db2cd526b3a8` (18e2ccb8f5), `wip/20260805T0836-18c8dbdde4df27d8` (229e3cec67), `wip/20260805T0837-18c8dbe336300ee0` (f214b13c42), `wip/20260805T0837-18c8dbe45245a4e0` (060cd9ba15), `wip/20260805T0837-18c8dbe61c2f5638` (2f2597e6bd), `wip/20260805T0837-18c8dbefbed6ab80` (dae975e284), `wip/20260805T0838-18c8dbf7227483e0` (08d527f25f), `wip/20260805T0838-18c8dbf828323100` (7cee5ab685), `wip/20260807T0149-18c962cd228f51e0` (e01ba3db45), `wip/20260807T0506-18c96d89a17f4908` (4f4a4bdf98), `wip/20260807T0508-18c96daee0fd2198` (32be5095c0), `wip/20260807T0508-18c96db06f3d0918` (9b736ec6e0), `wip/20260807T0508-18c96db160d76868` (27782246cb), `wip/20260807T0509-18c96db657d13460` (114d146c25), `wip/20260807T0509-18c96db8229b56c0` (e94c2a9bce), `wip/20260807T0513-18c96df0059304a0` (225b91c552), `wip/20260807T0513-18c96df0e774f608` (678020ade2), `wip/20260807T0513-18c96df61af975f8` (0a8a7f32e1), `wip/20260807T0516-18c96e14c9ee99f8` (f1cbe984e1), `wip/20260807T0518-18c96e3d2c7a18e0` (6f1aec4da3), `wip/20260807T0518-18c96e3e01bc55e0` (f103cacd9d), `wip/20260807T0519-18c96e4723e62110` (b15fc6574e), `wip/20260807T0519-18c96e4938181a60` (23d2bbfff8), `wip/20260807T0520-18c96e4f1e0a3710` (c321aeaa8a), `wip/20260807T0520-18c96e53e6c678e0` (f8bad11e1a), `wip/20260807T0520-18c96e58a47fce28` (c21af3d2fc), `wip/20260807T0521-18c96e60ea4e2168` (3cbe842ad7), `wip/20260807T0521-18c96e676dd2a300` (bb2fe7664c), `wip/20260807T0522-18c96e6da9dd5a38` (69ca870767), `wip/preserve-20260801/phenoai/fix--phenoai-trunk-action-pin` (45b09e7f9a)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `PhenoFastMCP-rb-archive-20261106`
- archived: False   branches: 9   default-branch commits: 100   disk: 51757 KB
- branches: `main` (669c8dc6f7), `pr-4` (94f2b8f483), `pr-8` (5978f73996), `pr-9` (8eec423cfb), `pr-work` (e1c3146d91), `work-4` (8aabc6478c), `work-8` (91591a45b0), `work-9` (c696333d1c), `wrapup/phenofastmcp-20261108` (bbef1ce6cf)
- unique content not present in PhenoShared: 182 file-blob(s) across the branches above

### `PhenoMCP`
- archived: True   branches: 2   default-branch commits: 1   disk: 452 KB
- branches: `main` (191d115e20), `recovery/preserve-20261110` (6a67d7fea9)
- unique content not present in PhenoShared: 116 file-blob(s) across the branches above

### `PhenoMLX-temp`
- archived: True   branches: 1   default-branch commits: 421   disk: 191352 KB
- branches: `main` (70529a8797)
- unique content not present in PhenoShared: 4356 file-blob(s) across the branches above

### `PhenoProc-archive-20261106`
- archived: False   branches: 3   default-branch commits: 100   disk: 11245 KB
- branches: `main` (835deb261b), `pr-68` (dc19c3b1ae), `work-68` (3d9821f1c2)
- unique content not present in PhenoShared: 15 file-blob(s) across the branches above

### `PhenoProc-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 100   disk: 11245 KB
- branches: `main` (835deb261b), `pr-68` (dc19c3b1ae), `work-68` (3d9821f1c2)
- unique content not present in PhenoShared: 15 file-blob(s) across the branches above

### `PhenoTooling`
- archived: False   branches: 5   default-branch commits: 589   disk: 275761 KB
- branches: `absorb-phenoUtils` (3c993fea23), `chore/redaction-and-artifact-sweep` (f0e0fbd889), `main` (b9ec4220f4), `security/h2-0.4.19-p30` (0fb7b98b60), `security/quinn-proto-0.11.19-rustls-0.23.45` (512eb6c23e)
- unique content not present in PhenoShared: 41158 file-blob(s) across the branches above

### `PhenoVCS-rb-archive-20261106`
- archived: False   branches: 4   default-branch commits: 100   disk: 598 KB
- branches: `main` (465479b564), `pr-147` (74db4922ff), `work-147` (747ea6ae5e), `wrapup/phenovcs-20261108` (af6e665bda)
- unique content not present in PhenoShared: 86 file-blob(s) across the branches above

### `Pine`
- archived: True   branches: 50   default-branch commits: 171   disk: 1048 KB
- branches: `chore/gitignore-adopt-template-2026-06-11` (19d0ed531b), `chore/governance-baseline` (00e1acc64c), `chore/phase0-2026-06-08-merge` (64d049367f), `chore/sha-pin-2026-06-16` (d925b54bff), `chore/slsa-release-attestation-2026-06-15` (d30ac0bb64), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/chore/slsa-release-attestation-2026-06-15` (3c636b4601), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/dependabot/github_actions/EmbarkStudios/cargo-deny-action-2` (3c2279c7eb), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/dependabot/github_actions/actions/checkout-7` (bfeb6ea27f), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/dependabot/github_actions/actions/setup-python-7` (a7a14abf42), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/dependabot/github_actions/actions/upload-artifact-7.0.2` (bb71ae2a62), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/dependabot/github_actions/gitleaks/gitleaks-action-3` (b620ea60e4), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/dependabot/npm_and_yarn/docs/npm_and_yarn-b51866c41c` (e44e1f31d6), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/docs/loader-architecture-adr-2026-06-11` (c0ed608383), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/feat/journey-impl` (923e555019), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/feature/L1.4-governance-keystone-2026-06-12` (4395eb7c71), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/fix/codeowners-apex` (b1d9ced17e), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/fix/loader-impl-2026-06-11` (51a9553d4c), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/fix/p3-rem-Pine-a` (f13701b12b), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/main` (c8e6f01c79), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/pr-3-fresh` (39dcaa1675), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/stash-recovery-2026-06-15` (4395eb7c71), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/wip/2026-06-17-Pine-pre-push-snapshot` (c840921efd), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/wip/2026-07-16-0026-auto` (cd609a20e9), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/wip/2026-08-02-e-dev-Pine` (46333322f6), `clean/batch2-20261014/7022f942bee64793945f0a88ba89e5ca/wip/Pine-nonff-snapshot-2026-06-17` (c840921efd), `dependabot/github_actions/EmbarkStudios/cargo-deny-action-2` (35c2551f07), `dependabot/github_actions/actions/checkout-7` (8fdb7e2513), `dependabot/github_actions/actions/setup-python-7` (6188d8884c), `dependabot/github_actions/actions/upload-artifact-7.0.2` (3fd69ee912), `dependabot/github_actions/gitleaks/gitleaks-action-3` (f7e1c10109), `dependabot/github_actions/trufflesecurity/trufflehog-3.99.8` (4ae1af0698), `dependabot/npm_and_yarn/docs/npm_and_yarn-b51866c41c` (52f4b8f7b1), `docs/loader-architecture-adr-2026-06-11` (e2ec974686), `feat/ghpages-docs` (0e8c3fa0cb), `feat/journey-impl` (abb3b5e32f), `feature/L1.4-governance-keystone-2026-06-12` (a913863600), `fix/codeowners-apex` (2878df087d), `fix/loader-impl-2026-06-11` (aafa31ba42), `fix/p3-rem-Pine-a` (bfdfbf817d), `main` (35771bd3fd), `pr-3-fresh` (5c5ecc39e9), `raw/batch2-20261014/chore/gitignore-adopt-template-2026-06-11` (20346a0e8a), `raw/batch2-20261014/chore/governance-baseline` (69ecf790d6), `raw/batch2-20261014/chore/phase0-2026-06-08-merge` (0cdbbd5b6e), `raw/batch2-20261014/chore/sha-pin-2026-06-16` (e81a23c748), `stash-recovery-2026-06-15` (a913863600), `wip/2026-06-17-Pine-pre-push-snapshot` (2bffc1b7de), `wip/2026-07-16-0026-auto` (817a7aa344), `wip/2026-08-02-e-dev-Pine` (b7094ada1f), `wip/Pine-nonff-snapshot-2026-06-17` (2bffc1b7de)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `Pine-rb-archive-20261106`
- archived: False   branches: 6   default-branch commits: 116   disk: 375 KB
- branches: `main` (1f45768ae7), `pr-58` (45781c3180), `pr-59` (d6ba2bf682), `work-58` (811544c665), `work-59` (08b8eeeeb5), `wrapup/pine-20261108` (846e265f5e)
- unique content not present in PhenoShared: 7 file-blob(s) across the branches above

### `Quillr-rb-archive-20261106`
- archived: False   branches: 10   default-branch commits: 100   disk: 613 KB
- branches: `main` (cc8e283b47), `pr-64` (7ee0d74321), `pr-71` (eba5caddff), `pr-74` (9687b04a1f), `pr-82` (bdb6bfa971), `work-64` (b65de2f48d), `work-71` (e10aabd001), `work-74` (8073f3ac3a), `work-82` (29d7447e5b), `wrapup/quillr-20261108` (5872f57d55)
- unique content not present in PhenoShared: 104 file-blob(s) across the branches above

### `Sidekick-archive-20261106`
- archived: False   branches: 5   default-branch commits: 123   disk: 557 KB
- branches: `main` (371b0b3306), `pr-111` (5950c95479), `pr-116` (413db88636), `pr-120` (02c0922939), `pr-work` (5fc203919f)
- unique content not present in PhenoShared: 25 file-blob(s) across the branches above

### `Sidekick-rb-archive-20261106`
- archived: False   branches: 5   default-branch commits: 123   disk: 557 KB
- branches: `main` (371b0b3306), `pr-111` (5950c95479), `pr-116` (413db88636), `pr-120` (02c0922939), `pr-work` (5fc203919f)
- unique content not present in PhenoShared: 25 file-blob(s) across the branches above

### `Sidekick-rb-archive-20261108`
- archived: False   branches: 5   default-branch commits: 124   disk: 559 KB
- branches: `main` (a560c01711), `pr-111` (5950c95479), `pr-116` (413db88636), `pr-120` (02c0922939), `pr-work` (5fc203919f)
- unique content not present in PhenoShared: 26 file-blob(s) across the branches above

### `Stashly-archive-20261106`
- archived: False   branches: 3   default-branch commits: 103   disk: 214 KB
- branches: `main` (eaa096ffc0), `pr-21` (ef37cb30f4), `pr-21-work` (d3c8e6d75a)
- unique content not present in PhenoShared: 7 file-blob(s) across the branches above

### `Stashly-rb-archive-20261106`
- archived: False   branches: 5   default-branch commits: 103   disk: 213 KB
- branches: `main` (f2b0e85d53), `pr-21` (1af100176d), `pr-21-fix` (8b77829a8d), `pr-23` (8b77829a8d), `pr-23-test` (f2b0e85d53)
- unique content not present in PhenoShared: 6 file-blob(s) across the branches above

### `Stashly-rb-archive-20261106-exact`
- archived: False   branches: 6   default-branch commits: 103   disk: 255 KB
- branches: `main` (3b3d451310), `pr-21` (5147a828ae), `pr-21-fix` (f4a30c2014), `pr-23` (f4a30c2014), `pr-23-test` (3b3d451310), `wrapup/stashly-20261108` (2ab16c4113)
- unique content not present in PhenoShared: 11 file-blob(s) across the branches above

### `Stashly-rb2-archive-20261106`
- archived: False   branches: 3   default-branch commits: 103   disk: 214 KB
- branches: `main` (eaa096ffc0), `pr-21` (ef37cb30f4), `pr-21-work` (d3c8e6d75a)
- unique content not present in PhenoShared: 7 file-blob(s) across the branches above

### `StealthStartup`
- archived: True   branches: 1   default-branch commits: 4   disk: 755 KB
- branches: `main` (1c2f99496f)
- unique content not present in PhenoShared: 32 file-blob(s) across the branches above

### `Tasken-archive-20261106`
- archived: False   branches: 5   default-branch commits: 102   disk: 674 KB
- branches: `main` (670e8efd99), `merge-test` (670e8efd99), `pr-100` (9b23fbed65), `pr-99` (bc9d010b64), `pr-99-work` (7924440f54)
- unique content not present in PhenoShared: 7 file-blob(s) across the branches above

### `Tasken-archive-20261106-exact`
- archived: False   branches: 5   default-branch commits: 102   disk: 674 KB
- branches: `main` (201d31cdb4), `merge-test` (201d31cdb4), `pr-100` (68878a3d4d), `pr-99` (637b7b9464), `pr-99-work` (bbf6081c03)
- unique content not present in PhenoShared: 7 file-blob(s) across the branches above

### `Tasken-rb-archive-20261106`
- archived: False   branches: 5   default-branch commits: 102   disk: 676 KB
- branches: `main` (670e8efd99), `merge-test` (670e8efd99), `pr-100` (9b23fbed65), `pr-99` (bc9d010b64), `pr-99-work` (7924440f54)
- unique content not present in PhenoShared: 7 file-blob(s) across the branches above

### `Tasken-rb-archive-20261108`
- archived: False   branches: 5   default-branch commits: 103   disk: 701 KB
- branches: `main` (95efd8d69e), `merge-test` (20a9821f17), `pr-100` (cb50e81526), `pr-99` (bc9d010b64), `pr-99-work` (7fbcc0d093)
- unique content not present in PhenoShared: 8 file-blob(s) across the branches above

### `Tracera-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 109   disk: 8145 KB
- branches: `main` (83aaa19dc5), `pr-1039` (e403a47f74), `work-1039` (f11e13474f)
- unique content not present in PhenoShared: 6348 file-blob(s) across the branches above

### `canvasApp`
- archived: True   branches: 1   default-branch commits: 13   disk: 23968 KB
- branches: `main` (83c510d8de)
- unique content not present in PhenoShared: 4214 file-blob(s) across the branches above

### `cvp-fixture`
- archived: False   branches: 3   default-branch commits: 6   disk: 20130 KB
- branches: `cvp-results` (750acedae8), `jcode` (863e14036a), `main` (b00c7abdeb)
- unique content not present in PhenoShared: 986 file-blob(s) across the branches above

### `exports-temp-archive-20261108`
- archived: False   branches: 1   default-branch commits: 2   disk: 20659 KB
- branches: `main` (6d183d94d2)
- unique content not present in PhenoShared: 551 file-blob(s) across the branches above

### `forgecode-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 205   disk: 8550 KB
- branches: `main` (ef49809ba4), `pr-277` (75f54e6e6e), `work-277` (18e729e941)
- unique content not present in PhenoShared: 4228 file-blob(s) across the branches above

### `herdr-session-adapter`
- archived: False   branches: 2   default-branch commits: 1   disk: 16 KB
- branches: `fix/fail-closed-session-boundaries` (8dc5b4b23a), `main` (669e7d8227)
- unique content not present in PhenoShared: 25 file-blob(s) across the branches above

### `nexus`
- archived: True   branches: 8   default-branch commits: 6   disk: 37 KB
- branches: `audit/ownership-20260722-nexus` (07585f80dd), `chore/t21-security-audit-sbom-slsa-2026-06-20` (42872dc1a4), `dependabot/cargo/serde-1.0.229` (2e70270787), `dependabot/cargo/thiserror-2.0.19` (60f551dc80), `dependabot/cargo/tokio-1.53.1` (ae94d57f27), `dependabot/github_actions/github-actions-b55a66e00e` (e47de920c5), `docs/t20-llms-txt-spec-quickstart-2026-06-20` (fac0db2591), `main` (7e4b614441)
- unique content not present in PhenoShared: 40 file-blob(s) across the branches above

### `phenotype-canonicalization`
- archived: True   branches: 1   default-branch commits: 8   disk: 118 KB
- branches: `main` (570e2c73af)
- unique content not present in PhenoShared: 1 file-blob(s) across the branches above

### `phenotype-registry-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 125   disk: 103836 KB
- branches: `main` (3f6d58a7a4), `pr-552` (b0cb8583d9), `work-552` (ab80f8a149)
- unique content not present in PhenoShared: 323 file-blob(s) across the branches above

### `phenotype-tooling`
- archived: False   branches: 6   default-branch commits: 589   disk: 276346 KB
- branches: `absorb-PhenoVCS` (0068286046), `fix/tasken-ci-issues` (eadf7d41dc), `main` (b9ec4220f4), `recovery/preserve-20261110` (3d4a4b0e76), `security/h2-0.4.19-p30` (680c1bb782), `security/quinn-proto-0.11.19-rustls-0.23.45` (16a3a998ea)
- unique content not present in PhenoShared: 49639 file-blob(s) across the branches above

### `tailnet-smb-setup`
- archived: False   branches: 1   default-branch commits: 20   disk: 62 KB
- branches: `main` (486fa3c623)
- unique content not present in PhenoShared: 21 file-blob(s) across the branches above

### `work-archive-20261105`
- archived: False   branches: 1   default-branch commits: 1   disk: 58261 KB
- branches: `main` (1a589b7f78)
- unique content not present in PhenoShared: 92 file-blob(s) across the branches above

### `zz-Parpoura-rb-archive-20261106`
- archived: False   branches: 4   default-branch commits: 104   disk: 5396 KB
- branches: `main` (a85bd38ce9), `pr-268` (248bc8ec9b), `pr-270` (065ba1cbe4), `pr-work` (4d0ec7d0fe)
- unique content not present in PhenoShared: 2374 file-blob(s) across the branches above

### `zz-QuadSGM-rb-archive-20261106`
- archived: False   branches: 5   default-branch commits: 101   disk: 8633 KB
- branches: `main` (fda864dd87), `pr-316` (6d8757a06f), `pr-341` (4717404d42), `work-316` (d2d2622f24), `work-341` (4717404d42)
- unique content not present in PhenoShared: 1684 file-blob(s) across the branches above

### `zz-aa-dep-AgentApiPlusPlus`
- archived: False   branches: 3   default-branch commits: 527   disk: 24291 KB
- branches: `dependabot/go_modules/github.com/go-chi/chi/v5-5.4.0` (5161497428), `main` (625afe9867), `wrapup/agentapi-build-artifacts-20261108` (0afad22d12)
- fork of: coder/agentapi (upstream archived=True)
- unique content not present in PhenoShared: 10483 file-blob(s) across the branches above

### `zz-aa-dep-AirLock`
- archived: False   branches: 94   default-branch commits: 553   disk: 105703 KB
- branches: `cherry-pick-local-ci` (fb543a62bc), `codex/pr16-observer-failures` (16a9fd8fea), `feat/codex-post-tool-use-hook` (16a9fd8fea), `integrate/cached-state-batch-a-20260905` (938e925262), `integration/fork-main-sync-20260827` (92a5ddd75a), `integration/linear-successor-pr6-20260829` (cf898d23f7), `main` (5eff65aa0a), `pr-13` (4cd60373d8), `release-please--branches--main` (4a1da5c01c), `wip/preserve-20260826-no-mistakes/orphan-blob-001` (c3e8a518ff), `wip/preserve-20260826-no-mistakes/orphan-blob-002` (7d82e3149b), `wip/preserve-20260826-no-mistakes/orphan-blob-003` (ae45b9aec9), `wip/preserve-20260826-no-mistakes/orphan-blob-004` (6052dc0852), `wip/preserve-20260826-no-mistakes/orphan-blob-005` (3c6c8cfb1e), `wip/preserve-20260826-no-mistakes/orphan-blob-006` (b30fa1b5d5), `wip/preserve-20260826-no-mistakes/orphan-blob-007` (64283a5927), `wip/preserve-20260826-no-mistakes/orphan-blob-008` (05f6dfcb41), `wip/preserve-20260826-no-mistakes/orphan-blob-009` (1759aeb343), `wip/preserve-20260826-no-mistakes/orphan-blob-010` (39d251d355), `wip/preserve-20260826-no-mistakes/orphan-blob-011` (a1ee75be76), `wip/preserve-20260826-no-mistakes/orphan-blob-012` (c5d46b498d), `wip/preserve-20260826-no-mistakes/orphan-blob-013` (097c22ef57), `wip/preserve-20260826-no-mistakes/orphan-blob-014` (5a21acb59d), `wip/preserve-20260826-no-mistakes/orphan-blob-015` (252f00db6d), `wip/preserve-20260826-no-mistakes/orphan-blob-016` (06fc4698c6), `wip/preserve-20260826-no-mistakes/orphan-blob-017` (5ee52aabf5), `wip/preserve-20260826-no-mistakes/orphan-blob-018` (34784b0a7f), `wip/preserve-20260826-no-mistakes/orphan-blob-019` (b446efe169), `wip/preserve-20260826-no-mistakes/orphan-blob-020` (1e647d3441), `wip/preserve-20260826-no-mistakes/orphan-blob-021` (af9cb8bb50), `wip/preserve-20260826-no-mistakes/orphan-blob-022` (418198a15f), `wip/preserve-20260826-no-mistakes/orphan-blob-023` (a7bde56902), `wip/preserve-20260826-no-mistakes/orphan-blob-024` (f5005b2f45), `wip/preserve-20260826-no-mistakes/orphan-blob-025` (fd6e212d67), `wip/preserve-20260826-no-mistakes/orphan-blob-026` (2492734e09), `wip/preserve-20260826-no-mistakes/orphan-tree-001` (6608a36808), `wip/preserve-20260826-no-mistakes/orphan-tree-002` (89593d4dca), `wip/preserve-20260826-no-mistakes/orphan-tree-003` (b63a3e41a5), `wip/preserve-20260826-no-mistakes/orphan-tree-004` (91cb7e1cec), `wip/preserve-20260826-no-mistakes/orphan-tree-005` (4596a948d8), `wip/preserve-20260826-no-mistakes/orphan-tree-006` (4d5ff2aa0a), `wip/preserve-20260826-no-mistakes/orphan-tree-007` (6329b44362), `wip/preserve-20260826-no-mistakes/orphan-tree-008` (998b950346), `wip/preserve-20260826-no-mistakes/orphan-tree-009` (dfbc45a04d), `wip/preserve-20260826-no-mistakes/orphan-tree-010` (d90958fa6f), `wip/preserve-20260826-no-mistakes/orphan-tree-011` (f5059dc102), `wip/preserve-20260826-no-mistakes/orphan-tree-012` (dab7c7b77b), `wip/preserve-20260826-no-mistakes/orphan-tree-013` (f615577cde), `wip/preserve-20260826-no-mistakes/orphan-tree-014` (9850f64531), `wip/preserve-20260826-no-mistakes/orphan-tree-015` (3710cd8104), `wip/preserve-20260826-no-mistakes/orphan-tree-016` (361a7a0e94), `wip/preserve-20260826-no-mistakes/orphan-tree-017` (8f1a4063cb), `wip/preserve-20260826-no-mistakes/orphan-tree-018` (263eb58374), `wip/preserve-20260826-no-mistakes/orphan-tree-019` (bac8b48730), `wip/preserve-20260826-no-mistakes/orphan-tree-020` (4fc634e275), `wip/preserve-20260826-no-mistakes/orphan-tree-021` (c27ad98130), `wip/preserve-20260826-no-mistakes/orphan-tree-022` (54e652703b), `wip/preserve-20260826-no-mistakes/orphan-tree-023` (c5dfcdf861), `wip/preserve-20260826-no-mistakes/orphan-tree-024` (c96b3a3fee), `wip/preserve-20260826-no-mistakes/orphan-tree-025` (34f68a2c9c), `wip/preserve-20260826-no-mistakes/orphan-tree-026` (fbb32e842d), `wip/preserve-20260826-no-mistakes/orphan-tree-027` (9acb5f378a), `wip/preserve-20260826-no-mistakes/orphan-tree-028` (2a3cc901d5), `wip/preserve-20260826-no-mistakes/orphan-tree-029` (030288c8ae), `wip/preserve-20260826-no-mistakes/orphan-tree-030` (3c4abd6371), `wip/preserve-20260826-no-mistakes/orphan-tree-031` (a1d6132f37), `wip/preserve-20260826-no-mistakes/orphan-tree-032` (ac5b198327), `wip/preserve-20260826-no-mistakes/orphan-tree-033` (d7638aed39), `wip/preserve-20260826-no-mistakes/orphan-tree-034` (26a85b8824), `wip/preserve-20260826-no-mistakes/orphan-tree-035` (7ca6c05b89), `wip/preserve-20260826-no-mistakes/orphan-tree-036` (dcf76f3891), `wip/preserve-20260826-no-mistakes/orphan-tree-037` (265465c643), `wip/preserve-20260826-no-mistakes/orphan-tree-038` (eb40c9b193), `wip/preserve-20260826-no-mistakes/orphan-tree-039` (a39c5a814f), `wip/preserve-20260826-no-mistakes/orphan-tree-040` (3ed9b95b8d), `wip/preserve-20260826-no-mistakes/orphan-tree-041` (45be54d0b8), `wip/preserve-20260826-no-mistakes/orphan-tree-042` (641f4f2a41), `wip/preserve-20260826-no-mistakes/orphan-tree-043` (90c7344648), `wip/preserve-20260826-no-mistakes/unreachable-001` (02284df012), `wip/preserve-20260826-no-mistakes/unreachable-002` (025d979c83), `wip/preserve-20260826-no-mistakes/unreachable-003` (53a1181bcb), `wip/preserve-20260826-no-mistakes/unreachable-004` (5cd05175a0), `wip/preserve-20260826-no-mistakes/unreachable-005` (60cd2bbf34), `wip/preserve-20260826-no-mistakes/unreachable-006` (6cb0327454), `wip/preserve-20260826-no-mistakes/unreachable-007` (7a7a1b5804), `wip/preserve-20260826-no-mistakes/unreachable-008` (8e07b0e1c6), `wip/preserve-20260826-no-mistakes/unreachable-009` (a03115769a), `wip/preserve-20260826-no-mistakes/unreachable-010` (ab59eb6f7b), `wip/preserve-20260826-no-mistakes/unreachable-011` (bc2d79afd0), `wip/preserve-20260826-no-mistakes/unreachable-012` (c616653bcf), `wip/preserve-20260829-no-mistakes/local-rebuild-head-7f0f8e15` (7f0f8e1500), `worktrees/upstream-diagnostics-rebuild-20260826` (cf898d23f7), `worktrees/upstream-diagnostics-rebuild-v2-20260826` (15796dcbad), `wrapup/airlock-checkout-20261108` (746de709be)
- fork of: kunchenguid/no-mistakes (upstream archived=False)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `zz-aa-dep-Bifrost`
- archived: False   branches: 6   default-branch commits: 5418   disk: 724385 KB
- branches: `feat/cf-access-edge-gate-20261017` (84b68d443f), `fix/bifrost-codex1` (db4275f99e), `fix/bifrost-license-attribution` (ff2fbd56c9), `fix/ci-base-trunk-mergify` (ae2323afbe), `gh-pages` (76f8ce141e), `main` (b8c9c82eed)
- fork of: maximhq/bifrost (upstream archived=False)
- unique content not present in PhenoShared: 17872 file-blob(s) across the branches above

### `zz-aa-dep-CliproxyApiPlusPlus`
- archived: False   branches: 2   default-branch commits: 3721   disk: 253550 KB
- branches: `main` (5cf47738fe), `upstream-sync/automated` (09591e030d)
- fork of: router-for-me/CLIProxyAPI (upstream archived=False)
- unique content not present in PhenoShared: 6074 file-blob(s) across the branches above

### `zz-aa-dep-CompoundSpheres3D`
- archived: False   branches: 1   default-branch commits: 108   disk: 209 KB
- branches: `main` (6c01cde4c5)
- fork of: MelvinShwuaner/Compound-Spheres (upstream archived=False)
- unique content not present in PhenoShared: 56 file-blob(s) across the branches above

### `zz-aa-dep-MobileCli`
- archived: False   branches: 42   default-branch commits: 368   disk: 1131 KB
- branches: `changelog-0.3.67` (1eba07b41f), `chore-fixed-lint` (2e757ead5d), `chore-npm-audit-fix` (51e96d1c92), `chore-update-go-ios` (6fafbba66b), `chore-update-license-2` (06a23e7e5d), `chore-update-license-3` (7cc7e0d19b), `chore-update-mobilecli` (82131d6c63), `chore-updated-go-mod` (c4e96d8093), `chore/changelog-0.3.76` (d3f3afd812), `chore/changelog-0.3.82` (3227016fe9), `chore/changelog-0.3.84` (ecae39235c), `chore/changelog-0.3.85` (17fa1eef79), `chore/gofmt` (462eb30c97), `docs-update-changelog` (b995b28457), `docs/changelog-0.3.71` (3f6976f98c), `docs/changelog-0.3.74` (eeac9f760b), `feat-add-notary-to-mac-binary` (f348ba12c1), `feat-adding-placeholder-to-android` (23895a7cc1), `feat-adding-server-version` (6aa00b733e), `feat-additional-tests` (5577e49f90), `feat-audio-support` (a3fdb20382), `feat-doctor` (4d0f76f781), `feat-record-video` (6ba0415dae), `feat-run-tests-on-windows` (3b3507b471), `feat-screencapture-settings` (31534cfe49), `feat-split-into-optional-depds` (2c647d3588), `feat-support-insecure-storage` (61789d8cb2), `feat/apps-clear` (0349f412cc), `feat/auth-login-provider` (2eca55562f), `feat/device-logs` (1574454c1e), `feat/session-url` (732c64cccf), `feat/simctl-spawn` (3c262e5f05), `feat/webview-url-title-rpc` (70dc69b4a0), `fix-collect-adb-appprocess-errors` (2f81588ad6), `fix-old-links` (578b0cde2b), `fix-websocket-timeouts` (85e5625e89), `fix/remove-stale-cmd-references` (4a2052e327), `main` (e194176a87), `refactor-simplify-function-complexity` (c6b710ace3), `refactor/fleet-to-remote` (bfc53dc198), `test-simplifying-tests` (cf2ab3b93f), `wip/2026-07-16-0027-auto` (05dd8f0f9b)
- fork of: mobile-next/mobilecli (upstream archived=False)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `zz-aa-dep-PhenoUnslothStudio`
- archived: False   branches: 2   default-branch commits: 6916   disk: 101707 KB
- branches: `docs/story-ledger-2026-10-21` (078171835c), `main` (600c2f92ec)
- fork of: unslothai/unsloth (upstream archived=False)
- unique content not present in PhenoShared: 6320 file-blob(s) across the branches above

### `zz-aa-dep-Planify`
- archived: True   branches: 63   default-branch commits: 6793   disk: 1239915 KB
- branches: `chore/bootstrap-claude-md` (27d5b15657), `chore/deploy-marker-Planify` (4b9407bdd2), `chore/hygiene-2026-06-08` (8636dfaa27), `chore/hygiene-bundle` (bc0c267b56), `chore/issue-templates-2026-06-08` (3efef398a3), `chore/pin-actions` (6a6a5f2810), `chore/root-name-fix` (090a540ed3), `chore/trunk-action-v2` (c5b35e1e1e), `chore/worklog-seed-Planify` (a4a6bb75ef), `cursor/analytics-export-field-name-7c40` (9709d991ce), `cursor/github-actions-gitignore-9dfa` (433b754fab), `cursor/workflow-and-agent-bugs-3b4f` (a278eb3318), `cursor/workflow-timeout-yaml-placement-0691` (a686cc0810), `docs/lossless-planify2-provenance-20260801` (2e2fc7118c), `docs/work-state-2026-06-08` (0ebffa8bf0), `fix/tsconfig-strict-mode` (035d3a9641), `frontend/legacy-forge-snapshot` (3e2ea97e47), `frontend/legacy-forge-wip` (3e2ea97e47), `frontend/plane-integration-adapter` (d4dcd09824), `frontend/planify-candidate-1` (f84140634a), `frontend/planify-eval-doc` (07f151cdbb), `frontend/planify-recovery-preserve` (f84140634a), `frontend/planify-rest-shim` (87daa898f1), `frontend/planify-shim-workspace` (d4dcd09824), `frontend/recovery-isolated` (0aafdf9692), `frontend/recovery-isolated-20260714` (0aafdf9692), `main` (5e418c837d), `master` (bdfc383eae), `preserve/local-mac-state` (9f068bc185), `sync/upstream-20260528` (d0a4adc55b), `wip/2026-06-18-Planify-l7-001-propagation` (0d7526dc8a), `wip/20260801T1014-18c7a6e3e1d75298` (1ab2276f4f), `wip/20260801T1015-18c7a6ebc355bb40` (619a83c5cb), `wip/20260801T1038-18c7a83716920538` (2e2fc7118c), `wip/20260801T2338-18c7d2c10c6afbf0` (83f497f3ed), `wip/preserve-20260802/planify2-local-main` (e6b8e23511), `wip/preserve-20260809T073438Z-planify2-dual-harness-source` (71fc9d1ec5), `wip/preserve-20260822-planify2/unreachable-02e3dc227fe9` (02e3dc227f), `wip/preserve-20260822-planify2/unreachable-09bc3fd43d9a` (09bc3fd43d), `wip/preserve-20260822-planify2/unreachable-110e7bcb7b90` (110e7bcb7b), `wip/preserve-20260822-planify2/unreachable-17207fd088cb` (17207fd088), `wip/preserve-20260822-planify2/unreachable-2825f242ffe8` (2825f242ff), `wip/preserve-20260822-planify2/unreachable-2ff9dd975174` (2ff9dd9751), `wip/preserve-20260822-planify2/unreachable-42d6be532545` (42d6be5325), `wip/preserve-20260822-planify2/unreachable-45e292aef225` (45e292aef2), `wip/preserve-20260822-planify2/unreachable-54b87d488065` (54b87d4880), `wip/preserve-20260822-planify2/unreachable-61d587ace6f9` (61d587ace6), `wip/preserve-20260822-planify2/unreachable-6a9aa2f07080` (6a9aa2f070), `wip/preserve-20260822-planify2/unreachable-77dc6f08eb20` (77dc6f08eb), `wip/preserve-20260822-planify2/unreachable-7d609fdf5135` (7d609fdf51), `wip/preserve-20260822-planify2/unreachable-7e490b00a6b9` (7e490b00a6), `wip/preserve-20260822-planify2/unreachable-7e5f7289fd3d` (7e5f7289fd), `wip/preserve-20260822-planify2/unreachable-7ec40a420045` (7ec40a4200), `wip/preserve-20260822-planify2/unreachable-a50734c8dc70` (a50734c8dc), `wip/preserve-20260822-planify2/unreachable-ad63769794cc` (ad63769794), `wip/preserve-20260822-planify2/unreachable-b7f14454d592` (b7f14454d5), `wip/preserve-20260822-planify2/unreachable-d1abf0a88f28` (d1abf0a88f), `wip/preserve-20260822-planify2/unreachable-d75fa5eca29f` (d75fa5eca2), `wip/preserve-20260822-planify2/unreachable-d9ca304c51fd` (d9ca304c51), `wip/preserve-20260822-planify2/unreachable-f4df500df949` (f4df500df9), `wip/preserve-20260822-planify2/unreachable-fc660525b5be` (fc660525b5), `wip/preserve-20260822-planify2/unreachable-fd4f04f6a7dc` (fd4f04f6a7), `wrapup/planify2-20261108` (68b4f41393)
- fork of: makeplane/plane (upstream archived=False)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `zz-aa-dep-TurboQuant`
- archived: False   branches: 14   default-branch commits: 358   disk: 5504 KB
- branches: `docs/turbo4-rematch-jun2026` (ace46fdb46), `experiment/asymmetric-kv` (d502cd41de), `experiment/context-scaling-fix` (367bb2dbbb), `experiment/decode-speed-parity` (2461b261d1), `experiment/layer-adaptive` (9208524a8b), `experiment/layer-adaptive-extended-ctx` (64209678ab), `experiment/moe-aware-gating` (7b3124abfd), `experiment/speed-optimization` (367bb2dbbb), `experiment/temporal-decay` (4ded8b89aa), `experiment/temporal-decay-prototype` (b42c027917), `main` (5862fd4a1a), `refract-v0.1` (a4c59a0b05), `ship/pr-90-curated` (8afc4bf3ea), `test/villines-probe-validation` (846590dda0)
- fork of: TheTom/turboquant_plus (upstream archived=False)
- unique content not present in PhenoShared: 1576 file-blob(s) across the branches above

### `zz-aa-dep-UnityDoorstop`
- archived: False   branches: 13   default-branch commits: 200   disk: 580 KB
- branches: `chore/consolidate-hygiene-commits` (cc3bdc9427), `chore/deploy-marker-DINOForge-UnityDoorstop` (478f5485a5), `chore/phenotype-tooling-doc-links` (032da26961), `chore/phenotype-tooling-workflows` (92973e3d4b), `chore/pin-actions` (d76aa18d05), `chore/sha-pin-2026-06-16` (1e6bc3a1aa), `chore/vscode-settings-align` (ada3ac92a2), `chore/workflow-hygiene-ubuntu-24` (57c24ef31d), `ci-template-deploy` (5b45eef42c), `main` (cbd300a403), `master` (6681d3a8d5), `snapshot-2026-06-07` (cc3bdc9427), `wip/2026-06-18-DINOForge-UnityDoorstop-wip` (96bf48b1e9)
- fork of: NeighTools/UnityDoorstop (upstream archived=False)
- unique content not present in PhenoShared: 783 file-blob(s) across the branches above

### `zz-archive-4sgm-archive`
- archived: True   branches: 5   default-branch commits: 5   disk: 4732 KB
- branches: `dependabot/npm_and_yarn/4sgm/frontend/npm_and_yarn-2db18c9a86` (0be9ab51af), `dependabot/uv/lupa-2.7` (9637b356f3), `dependabot/uv/uv-89d6ef7e3d` (06c90bb6ff), `dependabot/uv/uv-b700a9fad8` (f8e87d9d50), `main` (14c1beb470)
- unique content not present in PhenoShared: 1745 file-blob(s) across the branches above

### `zz-archive-AgilePlus-recovery-evidence`
- archived: True   branches: 1   default-branch commits: 2   disk: 100598 KB
- branches: `main` (fd1887fcfa)
- unique content not present in PhenoShared: 25 file-blob(s) across the branches above

### `zz-archive-agileplus-spec-harmonizer-tool`
- archived: True   branches: 1   default-branch commits: 3   disk: 15 KB
- branches: `main` (cfc0fb2e32)
- unique content not present in PhenoShared: 8 file-blob(s) across the branches above

### `zz-archive-grapheon`
- archived: False   branches: 10   default-branch commits: 664   disk: 426292 KB
- branches: `fix/nightly-smoke-test-database-url` (4867248596), `fix/owner-auto-merge-20260901-grapheon` (80bb2cb5b8), `fix/trunk-jq-20260902` (2d57f47ac8), `main` (f74c20039b), `preserve/grapheon/20260901/artifact/preserve-record-19fe36e550ea088793adb4c21257d65a1c42b7be` (4867248596), `preserve/grapheon/20260901/payload/alembic-4e649abf4bf77b9ee81d7d21ab281c0377e4976c` (c9fe182c81), `preserve/grapheon/20260901/payload/crates-0019b74b437f0cdc132adbf652d36c5290324ae4` (c9fe182c81), `preserve/grapheon/20260901/payload/frontend-6cecc4a4cfadc3050a8d39a995587dabd2fbf6b7` (c9fe182c81), `preserve/grapheon/20260901/payload/src-be5418dae41ad83482b193b69620c7024aef9c6d` (c9fe182c81), `security/quinn-proto-0.11.19-rustls-0.23.45` (81661cd431)
- unique content not present in PhenoShared: 724420 file-blob(s) across the branches above

### `zz-archive-pheno-drift-detector`
- archived: True   branches: 1   default-branch commits: 1   disk: 8 KB
- branches: `main` (61d587ace6)
- unique content not present in PhenoShared: 2 file-blob(s) across the branches above

### `zz-archive-pheno-predict`
- archived: True   branches: 1   default-branch commits: 2   disk: 11 KB
- branches: `main` (54b87d4880)
- unique content not present in PhenoShared: 5 file-blob(s) across the branches above

### `zz-localbase-rb-archive-20261106`
- archived: False   branches: 3   default-branch commits: 101   disk: 104580 KB
- branches: `main` (1367be122f), `pr-44` (db11577719), `work-44` (d03c70f976)
- unique content not present in PhenoShared: 1821 file-blob(s) across the branches above

### `zz-pause-inc-FocalPoint`
- archived: True   branches: 57   default-branch commits: 510   disk: 827371 KB
- branches: `apps-extract-all` (3d8236cd7c), `archive/2026-06-15-30-pillar-fleet` (5df6904e9e), `audit/crossrepo-canonical-merge-2026-06-12` (26918c772e), `chore-feature-FocalPoint` (4d88ff6523), `chore-feature-focalpoint` (53bde68af8), `chore-stabilize-FocalPoint` (bcb8c63cce), `chore/audit-safe-workflows-0605` (5080492183), `chore/audit-safe-workflows-0605-r2` (8bfaddad49), `chore/audit-safe-workflows-0605-r4` (f0d6c4768b), `chore/focalpoint-ios-untrack-build-artifacts` (417defb35f), `chore/focalpoint-unblock-stack` (512fff2550), `chore/focus-error-unification-2026-06-13` (e0c58058e1), `chore/hygiene-bundle-2026-06-08` (7173f974b0), `chore/l3-57-pheno-plugin-registry-2026-06-11` (5728451bcc), `chore/l4-80-pheno-otel-backends-2026-06-11` (25617cfa91), `chore/l5-87-focus-repo-specs-2026-06-11` (99e9b24ccb), `chore/l5-89-worktree-collapse-2026-06-11` (ede1463869), `chore/l5-91-stash-cleanup-2026-06-11` (1566ba3ba9), `chore/pin-actions` (69e53ace12), `chore/remove-status-2026-06-08` (534de1ebe8), `chore/renovate-2026-06-08` (7dcaac56e6), `chore/stale-pr-bot-2026-06-08` (b84bae8762), `chore/tokio-tighten` (0048c90b36), `chore/v24-71-pillar-cycle-14-p1-2026-06-22` (e1a03869d5), `chore/v24-T2-L14-p99-dashboard-2026-06-22` (9eb9ef8d3c), `chore/v25-71-pillar-cycle-15-p1-2026-06-22` (d9c69f6ed8), `chore/w1-2-archive-cheap-llm-mcp-2026-06-15` (fc1a774de5), `chore/w5-adrs-sota-2026-06-15` (1e2fd8afd2), `chore/workflow-hygiene-ubuntu-24` (4a25032c98), `chore/worklog-seed-FocalPoint` (e7342bc22d), `chore/yamllint-2026-06-08` (8437e3b3c5), `ci/pin-trufflehog` (830034ef69), `cursor/workflow-permissions-conflict-1779` (e2e2fe4306), `dependabot/go_modules/BytePort/backend/byteport/go_modules-ef8c930ea6` (f606777d34), `docs/work-state-header` (db7535b3d2), `feat/cargo-deny` (18c822c2d2), `feat/v20-l27-pact-2026-06-22` (921648b457), `fix/build5-untrack` (ba7c78a108), `fix/ci-checkout-phenoobservability` (4da4eff313), `fix/ci-sibling-repo-20260605` (839106fe59), `fix/json-macro-and-msrv-clean` (4a25032c98), `fix/mcp-http-sse-tests-private-tools` (87a66b83dc), `fix/notion-readwise-parsers-20260529` (d9ea52ef36), `fix/observably-macros-git-dep` (8197255122), `fix/openssl-update` (e60711cc9f), `fix/registry-restore-status-clean-2026-06-21` (c5b68c0db4), `fix/trufflehog-setup-pin-0605` (d5398cdadd), `fix/websocket-msg-text-20260605` (a4cf360c8c), `fix/worktree-cleanup-0605` (18277a6e14), `fp-rebase-pr82` (f331d96731), `gh-pages` (c239071218), `hygiene/canonical-cleanup` (8ca842066d), `legacy/focalpoint-wip-snapshot-2026-07-15` (be0570cb1a), `main` (b1f1b9ef26), `phenotype-unity/migration-guide` (e6a55b648d), `wip-2026-06-19-v8-batch-11F-otel-coverage-llms` (67ee8291f7), `wip/2026-06-18-FocalPoint-l7-001-propagation` (f2373d77dc)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `zz-pause-inc-QuadSGM`
- archived: True   branches: 31   default-branch commits: 160   disk: 9752 KB
- branches: `chore/20260430-pin-actions-v2` (73d57ef758), `chore/add-funding-2026-05-02` (ccb2c5e705), `chore/expand-codeowners` (279e60e07d), `chore/hygiene-bundle` (78ad19c966), `chore/justfile-2026-06-08` (035dd06454), `chore/main-snapshot-2026-06-10-v2` (1a0e4e03d9), `chore/pin-action-shas-1777072799-4141` (d5c43feac4), `chore/pin-actions` (e57f34a1f2), `chore/pin-actions-sha` (5fc5334fa9), `chore/pin-github-actions-sha` (1c6e0c7b1b), `chore/push-main-snapshot-2026-06-10` (1a0e4e03d9), `chore/shell-hygiene` (431f470af1), `chore/trufflehog-20260502` (4990de489e), `chore/workflow-hygiene-20260606-QuadSGM` (c21e369d05), `codex/quadsgm-worklog-index` (a88836f8f1), `dependabot/github_actions/github-actions-a7a7298767` (8f39407192), `dependabot/npm_and_yarn/4sgm/frontend/npm-340e785085` (12d2b3f3d8), `dependabot/pip/4sgm/mcp_server/pip-deab29a4be` (016c82669a), `dependabot/uv/uv-295b8e3527` (cb8c774a48), `docs/work-state-2026-06-08` (78ad19c966), `feat/add-trufflehog-20260502-b` (d819fb1295), `feat/journey-impl` (b137520e73), `fix/coverage-workflow-uses` (041d1cd91d), `fix/pin-setup-python` (317b778ae5), `fix/quadsgm-version-align` (80e0b77351), `hygiene/preserve-canonical-20260605` (78ad19c966), `hygiene/preserve-canonical-20260605-v2` (78ad19c966), `main` (5cdde0cf76), `wip/2026-06-18-quadsgm-justfile` (251461eecd), `wip/QuadSGM-dirty-2026-06-17` (484dfa1f03), `wip/QuadSGM-nonff-snapshot-2026-06-17` (484dfa1f03)
- unique content not present in PhenoShared: repository too large / too many branch trees to verify, or content absent from every local bundle and mirror

### `zz-rich-cli-kit-archive-20261106`
- archived: False   branches: 17   default-branch commits: 118   disk: 13740 KB
- branches: `main` (a86bd4a0b5), `pr-100` (f7ba20b346), `pr-101` (c0f2aee43b), `pr-88` (b7c3970975), `pr-92` (e5dcc04200), `pr-96` (f1b2344648), `pr-97` (ee16b5360b), `pr-98` (83079cdc0a), `pr-99` (0277ba0fb9), `work-100` (4eb69ec1b0), `work-101` (d32e6ede8a), `work-88` (400c7d9353), `work-92` (92e1e64ed0), `work-96` (13f8dafa35), `work-97` (4bef0861b7), `work-98` (8b42909716), `work-99` (d6946970eb)
- unique content not present in PhenoShared: 24 file-blob(s) across the branches above

### `zz-rich-cli-kit-rb-archive-20261106`
- archived: False   branches: 17   default-branch commits: 118   disk: 13740 KB
- branches: `main` (a86bd4a0b5), `pr-100` (f7ba20b346), `pr-101` (c0f2aee43b), `pr-88` (b7c3970975), `pr-92` (e5dcc04200), `pr-96` (f1b2344648), `pr-97` (ee16b5360b), `pr-98` (83079cdc0a), `pr-99` (0277ba0fb9), `work-100` (4eb69ec1b0), `work-101` (d32e6ede8a), `work-88` (400c7d9353), `work-92` (92e1e64ed0), `work-96` (13f8dafa35), `work-97` (4bef0861b7), `work-98` (8b42909716), `work-99` (d6946970eb)
- unique content not present in PhenoShared: 24 file-blob(s) across the branches above

### `zz-zz-agentcheck-PhenoGfx`
- archived: True   branches: 11   default-branch commits: 378   disk: 999 KB
- branches: `dependabot/cargo/cargo-51247cdd26` (ac38f3b562), `docs/mdbook-site` (c00f57dbc8), `fix/ci-deny-v2-voxel-validation` (b3d5fb80fa), `fix/hosted-gate-repairs-inherited` (7bc5d071a2), `fix/preserve-resident-on-save-failure` (214aced876), `fix/protobuf-bump-20260908` (eb895faf85), `fix/rustdoc-intra-doc-links` (7eb2528829), `main` (089bdd3ef8), `pr/docs-mdbook-merge` (455af207af), `raw/8fab9781` (8fab97812b), `test/voxel-mesher-round-trip` (2ed03c220e)
- unique content not present in PhenoShared: 539 file-blob(s) across the branches above

### `zz-zz-agentcheck-PhenoInfra`
- archived: True   branches: 7   default-branch commits: 250   disk: 11236 KB
- branches: `config/A18-license-adoption` (b48c62a6ed), `dependabot/cargo/iac/iac-rust-deps-f3731e1a66` (533f727af0), `dependabot/cargo/iac/landing-bootstrap/clap-4.6.7` (5b7a2fd056), `dependabot/cargo/iac/landing-bootstrap/ureq-3.4.2` (0b1fff7fd6), `main` (ffaccf25b5), `mergify/configuration-deprecated-update` (001c6da5d2), `wrapup/phenotype-infra-20261108` (52fd8ec339)
- unique content not present in PhenoShared: 98 file-blob(s) across the branches above

### `zz-zz-agentcheck-docs-5`
- archived: True   branches: 1   default-branch commits: 11   disk: 2482 KB
- branches: `main` (eef3262161)
- unique content not present in PhenoShared: 497 file-blob(s) across the branches above

### `zz-zz-agentcheck-zz-pause-Agentora`
- archived: True   branches: 13   default-branch commits: 229   disk: 9572 KB
- branches: `dependabot/github_actions/github-actions-e5863c0014` (defd78627c), `docs/origin-lineage-correction-20260901` (1d65f5c9df), `docs/origin-upstream-divorce-20260901` (3dabd509c2), `docs/truthful-publication-security-posture` (d53f42ce09), `feat/agentora-workflow-stress-demo` (89d1bc257a), `fix/infisical-runner-label-20260827` (3ac5a214dc), `fix/owner-auto-merge-20260902` (fe8be5ed4f), `fix/post-merge-reconcile-20260901` (7fa0d809d7), `main` (4bdf984152), `mergify/configuration-deprecated-update` (be4e9fdda7), `pr-203-head` (275539280f), `raw/3f98ef78` (3f98ef7834), `wrapup/recovered-wt-agentora-clippy-20260911-20261108` (366fccbdc4)
- unique content not present in PhenoShared: 2009 file-blob(s) across the branches above

