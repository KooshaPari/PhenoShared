# PhenoShared — local-only branch tips, archived 2026-11-10

## What this is

`KooshaPari/PhenoShared` had **59 commits across 39 branches that exist only on
this laptop**. Verified against a fresh `git fetch --prune origin` on 2026-11-10:
8 of those branches are absent from `origin` entirely, and `main` itself was 1
commit ahead. Every one of those commits was unrecoverable if this disk failed.

This bundle captures **every local branch tip** (not just the branches missing
from `origin`), because a branch that exists on `origin` can still carry local
commits that `origin`'s version of that branch does not contain. Two commits
were lost in a first attempt that bundled only the local-only branches: they
lived on `layer/governance-happy-path-claims`, which exists on `origin` with a
different tip.

## Files

| File | What it is |
|---|---|
| `PhenoShared-local-tips-20261110.bundle.part00/01/02` | The bundle, split into 90 MB parts because GitHub rejects files over 100 MB. md5 of the reassembled bundle: `35b1529120680b24437ad2a9c4617448` |
| `PhenoShared-local-tips-20261110.RESTORE.sh` | Reassembles, verifies the checksum, and clones. Verified by an actual restore, not by `git bundle verify` alone. |

## How to restore

```bash
./PhenoShared-local-tips-20261110.RESTORE.sh /tmp/phenoshared-recovered
git -C /tmp/phenoshared-recovered switch -c fix/lazy-acquire origin/fix/lazy-acquire
```

Branches arrive as `refs/remotes/origin/<branch>`.

## Verification performed

- Reassembled bundle md5 matches `35b1529120680b24437ad2a9c4617448`.
- `git clone` from the bundle succeeded; 62 refs restored.
- All **59** local-only commits were confirmed present in the restored clone
  (`git cat-file -e` on every one, 0 missing).
- `fix/lazy-acquire` tip matches the source exactly (`0f7360c144be15cae6b055a4328b26dc49a20218`).

## Known caveat

On a case-insensitive filesystem, git warns that
`.github/PULL_REQUEST_TEMPLATE.md` and `.github/pull_request_template.md`
collide. Both exist in the history; a checkout keeps one of them. The history is
intact either way — this is a filesystem artifact, not data loss.

## Branches captured (local tip vs origin)
| `build/merged-tls` | `db22b26790c1` | `-` | 0 |
| `chore/a11y-verify` | `0be871c9a8d1` | `-` | 0 |
| `chore/pin-action-refs` | `258e3cbc9d86` | `258e3cbc9d86` | 0 |
| `chore/pin-action-refs-clean` | `4f6515f7ec66` | `-` | 0 |
| `ci/coverage-per-crate` | `3f110ecb2eb2` | `-` | 1 |
| `ci/remeasure-baselines` | `a8c9d3835448` | `-` | 7 |
| `ci/windows-job-object-test` | `b7f5fb82666e` | `-` | 1 |
| `docs/absorption-evaluation` | `70a1c0aed5fe` | `-` | 3 |
| `feat/absorb-dagrun` | `342be10001cd` | `342be10001cd` | 0 |
| `feat/brokerd-write-api` | `358ac8fcd137` | `358ac8fcd137` | 0 |
| `feat/brokerd-write-api-squashed` | `a008ac576443` | `-` | 1 |
| `feat/launchd-service` | `2ddd224aedbe` | `-` | 2 |
| `feat/mcp-ca-pinning` | `92a8c7c38cff` | `-` | 0 |
| `feat/promote-nontq-perf-core-hwledger` | `9b89e2d9be12` | `-` | 3 |
| `feature/pii-sweep-path-repair` | `568ad1081b9e` | `-` | 2 |
| `fix/actionlint-three-errors` | `2ca517a7661c` | `-` | 1 |
| `fix/bounded-lease-lock` | `aa65f8b886d8` | `-` | 1 |
| `fix/cargo-audit-4-vulns` | `84228196260a` | `-` | 1 |
| `fix/coverage-missing-group` | `e8ee424090ab` | `-` | 0 |
| `fix/dead-action-pins-2` | `0277bf4e47b9` | `-` | 4 |
| `fix/disabled-workflow-annotation` | `1b78fb042f11` | `-` | 1 |
| `fix/docs-build-vue-resolution` | `06c5e04cc015` | `-` | 1 |
| `fix/docs-validation-paths` | `83399798653d` | `-` | 1 |
| `fix/e2e-invalid-json-assertion` | `8eaf159cb9c9` | `-` | 1 |
| `fix/e2e-unknown-type-assertion` | `6a9774486305` | `-` | 1 |
| `fix/governance-claims-and-formatting` | `9864c9879b60` | `-` | 2 |
| `fix/guard-claim-false-positive` | `6bfc01e63a38` | `6bfc01e63a38` | 0 |
| `fix/guard-merge-base` | `b34d3a7305b7` | `-` | 1 |
| `fix/lazy-acquire` | `0f7360c144be` | `-` | 9 |
| `fix/lease-owner-identity` | `6402d4a0111b` | `-` | 1 |
| `fix/nonblocking-lease-lock` | `4f0e3c5118c6` | `-` | 0 |
| `fix/osv-scanner-cli` | `a3a05f327359` | `-` | 1 |
| `fix/pages-deployer-duplication` | `6116b56875c8` | `-` | 1 |
| `fix/pii-sweep-broken-workflow-refs` | `f3b330abf1f4` | `-` | 2 |
| `fix/promptscrape-crashed-status` | `afaa5ecfef3f` | `afaa5ecfef3f` | 0 |
| `fix/promptscrape-human-filter` | `cbd5f810a6c2` | `-` | 0 |
| `fix/promptscrape-status-enum` | `9d9ea0441408` | `9d9ea0441408` | 0 |
| `fix/release-attestation-step` | `577d202b55dc` | `-` | 1 |
| `fix/scorecard-codeql-pin` | `f8db4a8daa97` | `-` | 2 |
| `fix/scorecard-publish-permissions` | `cccda8beaf35` | `-` | 2 |
| `fix/trufflehog-scan-range` | `7d62d311faf5` | `-` | 1 |
| `fix/trunk-config` | `1b78fb042f11` | `-` | 1 |
| `fix/trunk-config-valid` | `41cbfa9dbcc5` | `-` | 1 |
| `fix/trunk-format-disabled-workflows` | `44b5a00a3e60` | `-` | 1 |
| `fix/trunk-rust-runtime` | `24bec7cd7719` | `-` | 1 |
| `fix/trunk-toolchain-pin` | `e3f45590bc05` | `-` | 1 |
| `fix/trunk-trailing-space` | `3a4d90d136c7` | `-` | 1 |
| `fix/trunk-trailing-space-2` | `33a8a101b814` | `-` | 1 |
| `fix/windows-job-object` | `836564c37505` | `-` | 1 |
| `layer/a11y-gate-repair` | `0be871c9a8d1` | `0be871c9a8d1` | 0 |
| `layer/cargo-audit-vulns` | `c6e2e0b37d7c` | `-` | 1 |
| `layer/coverage-floor-sharecli-surface` | `90a97c680cbc` | `90a97c680cbc` | 0 |
| `layer/governance-happy-path-claims` | `4f5557bc8cda` | `224d828eff0e` | 2 |
| `layer/home-path-tail` | `64e7bec7a719` | `d2b43b756a49` | 0 |
| `layer/jsts-coverage-ratchet` | `5d113fbc1642` | `79dc4dee38bc` | 0 |
| `layer/lint-format-clean` | `e8ee424090ab` | `-` | 0 |
| `layer/lint-format-repair` | `ad667428ba51` | `-` | 0 |
| `layer/lint-format-repair-2` | `ad667428ba51` | `-` | 0 |
| `layer/lint-format-repair-main` | `6ec4ae5630aa` | `-` | 0 |
| `layer/xdd-markdown-lint` | `6ec4ae5630aa` | `-` | 0 |
| `main` | `c682ec2d8232` | `ef81510b0662` | 1 |

## The 59 commits that exist only locally
- `4f5557bc8cda` 2026-11-09 merge: origin/main into the dagrun absorption
- `0d243cf7950f` 2026-11-09 feat(absorb): absorb dagrun into cmd/dagrun as the one work-DAG product
- `c6e2e0b37d7c` 2026-11-09 fix(security): clear the quick-xml 0.26 cargo-audit vulnerabilities
- `e3f45590bc05` 2026-11-09 fix(ci): pin the Trunk job to the workspace toolchain
- `0f7360c144be` 2026-11-09 merge: bring main into fix/lazy-acquire
- `a8c9d3835448` 2026-11-09 fix(ci): keep cargo's stdout and stderr separate in the membership check
- `92ef87060331` 2026-11-09 style(coverage): apply taplo's alignment to the membership ledger
- `85f2a3789f24` 2026-11-09 docs(coverage): reword the membership ledger so the happy-path guard accepts it
- `b34d3a7305b7` 2026-11-09 fix(ci): diff the happy-path guard against the merge-base, not a frozen base
- `45689b49f681` 2026-11-09 style(coverage): align the baseline file's inline comments per taplo
- `b7b8bdb43a32` 2026-11-09 ci(coverage): account for every workspace member in the coverage gate
- `b5e8974d886e` 2026-11-09 docs(coverage): reword two baseline comments so the happy-path guard accepts them
- `569c79b8e4ff` 2026-11-09 chore(branch): reconcile the rebased tip with the published branch
- `8de50936dd32` 2026-11-09 docs(broker): reword two comments so the happy-path guard stops flagging them
- `c2c2fe4e15ae` 2026-11-09 docs(broker-mcp): stop promising that acquire launches the browser
- `6d5a88e48aa4` 2026-11-09 fix(broker-mcp): report daemon timeouts as timeouts, not as unreachable
- `bd9f2918684e` 2026-11-09 fix(broker): launch the browser lazily so acquiring a lease is cheap
- `568ad1081b9e` 2026-11-09 fix(campaign): stop 28 scripts depending on one machine's absolute home path
- `ef32edf4f5df` 2026-11-09 fix(campaign): stop 63 scripts depending on one machine's absolute home path
- `7965cb9cee10` 2026-11-09 ci(coverage): re-measure the per-group baselines on current main
- `575a7a7773ae` 2026-11-09 docs(broker-mcp): stop promising that acquire launches the browser
- `c682ec2d8232` 2026-11-09 fix(campaign): stop 63 scripts depending on one machine's absolute home path
- `33e754835632` 2026-11-09 fix(broker-mcp): report daemon timeouts as timeouts, not as unreachable
- `a0eab443488c` 2026-11-09 fix(broker): launch the browser lazily so acquiring a lease is cheap
- `44b5a00a3e60` 2026-11-09 fix(ci): format the disabled release-macos workflow
- `9864c9879b60` 2026-11-09 fix(ci): format the disabled release-macos workflow
- `0fb0e51e3be4` 2026-11-09 fix(ci): satisfy the happy-path guard and the Trunk formatter
- `6116b56875c8` 2026-11-09 fix(ci): retire the duplicate GitHub Pages deployer
- `33a8a101b814` 2026-11-09 fix(ci): strip trailing whitespace Trunk's formatter flags
- `3a4d90d136c7` 2026-11-09 fix(ci): drop a trailing space that Trunk's formatter flags
- `24bec7cd7719` 2026-11-09 fix(ci): give Trunk a Rust old enough for edition 2024
- `6a9774486305` 2026-11-09 fix(ci): assert the daemon's actual UNKNOWN_TYPE error code
- `9b89e2d9be12` 2026-11-09 fix(hwledger): use axum 0.8 route capture syntax
- `3f110ecb2eb2` 2026-11-09 ci: split root coverage per crate group and re-baseline the aggregate floor
- `8eaf159cb9c9` 2026-11-09 fix(ci): match the daemon's real error code in the E2E assertion
- `cccda8beaf35` 2026-11-09 fix(ci): give Scorecard the OIDC permission its own publish step needs
- `b7f5fb82666e` 2026-11-09 ci: exercise the browser process-tree teardown on Windows
- `79720702c0bb` 2026-11-09 fix(workspace): exclude hwledger Tauri shell from workspace members
- `7d62d311faf5` 2026-11-09 fix(ci): give Trufflehog a scan range with commits in it
- `577d202b55dc` 2026-11-09 fix(ci): use a step action for build provenance, not a reusable workflow
- `41cbfa9dbcc5` 2026-11-09 fix(ci): replace the invented trunk config with a valid one
- `06c5e04cc015` 2026-11-09 fix(ci): install root deps so the docs theme can resolve vue
- `c60fa471d45e` 2026-11-09 feat(workspace): promote non-TQ perf-core and hwledger crates
- `1b78fb042f11` 2026-11-09 fix(ci,docs): land the disabled-workflow annotation and the theme CSS import
- `f3b330abf1f4` 2026-11-09 fix(ci): pin every action reference to a commit SHA
- `b3ced7e3b5eb` 2026-11-09 fix(ci): repair three workflow references destroyed by the PII sweep
- `6402d4a0111b` 2026-11-09 fix(browser): bind leases to the owner process instance, not just its pid
- `84228196260a` 2026-11-09 fix(security): clear all four cargo-audit vulnerabilities
- `2ca517a7661c` 2026-11-09 fix(ci): clear all four actionlint findings
- `83399798653d` 2026-11-09 fix(ci): correct two wrong paths in docs-validation
- `a008ac576443` 2026-11-09 feat(broker): add mutation routes so the daemon is the single lease authority
- `0277bf4e47b9` 2026-11-09 fix(ci): repin taiki-e/install-action to a SHA that actually works
- `aa65f8b886d8` 2026-11-09 fix(browser): bound the lease store lock wait instead of blocking a worker
- `2ddd224aedbe` 2026-11-09 chore(deploy): stage TLS for the daemon without enabling it yet
- `836564c37505` 2026-11-08 fix(cdp): terminate the browser tree with a Windows job object
- `127cbfdc624b` 2026-11-08 feat(deploy): ship a macOS launchd unit for the browser broker
- `70a1c0aed5fe` 2026-11-08 docs(absorb): evaluate the absorption landscape as it actually stands
- `f8db4a8daa97` 2026-11-08 fix(ci): repin scorecard's codeql upload-sarif to a SHA that resolves
- `a3a05f327359` 2026-11-08 fix(ci): run the OSV scanner as a CLI, not as a non-existent action
