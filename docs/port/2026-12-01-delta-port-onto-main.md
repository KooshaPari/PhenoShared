# Port DELTA branches onto origin/main (03b091032)

Date: 2026-12-01
Port branch: `feat/land-24-port` (based on `origin/main` = `03b091032e54c699b02705740edbd4e10cf6d368`)
Source spec: `~/CodeProjects/temp/port-spec.md`
Working audit trail: `~/CodeProjects/temp/helio-port.md`

## Outcome

**0 of 18 branches could be landed** under the spec's conflict policy (no hand-merging of source).

Every branch carries at least one file whose blob differs from `origin/main`, but **every one of
those differing files also conflicts** on a 3-way apply. Cause, measured: each branch is 1–7
commits ahead of a merge-base that is **384–1268 commits behind** current `main`, so `main` has
moved through the same lines the branch touches. No branch's changed files apply cleanly.

| branch | main commits ahead of merge-base | branch commits ahead of merge-base |
|---|---|---|
| feat/p2b-external-fts5-2026-06-26 | 1142 | 1 |
| feat/p1a-checkpointer-config-v2-2026-06-26 | 1142 | 1 |
| docs/forgecode-sladge-current | 1268 | 1 |
| chore/gitignore-151 | 384 | 3 |
| renames/helioslite | 982 | 7 |

## Method

For each branch, in the spec's smallest-first order:
1. `merge-base = git merge-base origin/main origin/<branch>`.
2. Differing set = touched files whose `origin/<branch>` blob differs from `origin/main`.
3. Reproduce `git apply --3way` per file with `git merge-file` (base = merge-base version,
   ours = worktree, theirs = branch version). `git apply --3way` itself is unusable in this
   linked worktree (it collides on its own `index.lock`); `git merge-file` gives byte-identical
   3-way semantics and never touches the index. Conflict sets were cross-checked against a real
   `git apply --3way` in a fresh clone for branches 2, 3, 12 and 15 — identical results.
4. Mechanical files (`Cargo.lock`, `Cargo.toml`, `.github/**`) would be resolved to main's side;
   any conflict in `crates/**/src/**` or `docs/**` (or any other non-mechanical path) → DEFER.

## Conflict matrix

| # | branch | result | conflicting files |
|---|---|---|---|
| 1 | feat/p2b-external-fts5-2026-06-26 | DEFERRED | crates/forge_repo/src/conversation/conversation_repo.rs |
| 2 | feat/p1a-checkpointer-config-v2-2026-06-26 | DEFERRED | crates/forge_main/src/main.rs, crates/forge_repo/src/database/checkpoint.rs |
| 3 | feat/p0-defork-docs-20260628 | DEFERRED | .gitignore, README.md |
| 4 | fix/p1-secret-debug-redaction-20260628 | DEFERRED | crates/forge_domain/src/auth/new_types.rs, crates/forge_infra/src/auth/mcp_credentials.rs, crates/forge_infra/src/auth/strategy.rs |
| 5 | docs/p4-threat-model-ops-20260628 | DEFERRED | docs/operations/runbook.md, docs/operations/slo.md, docs/security/threat-model.md |
| 6 | fix/release-owner-single-pipeline-main-20260828 | DEFERRED | .github/workflows/ci.yml, crates/forge_ci/src/workflows/ci.rs, crates/forge_ci/tests/ci.rs |
| 7 | safety/daemon-context-forward-20260820-merge | DEFERRED | crates/forge_dbd/src/server.rs, crates/forge_repo/src/conversation/conversation_repo.rs, crates/forge_repo/src/daemon_repo.rs |
| 8 | fix/p3-concurrency-verify-20260628 | DEFERRED | crates/forge3d/src/pidfile.rs, crates/forge_eventsource_stream/src/utf8_stream.rs, crates/forge_infra/src/mcp_client.rs, crates/forge_main/src/main.rs |
| 9 | feat/p2-resilience-unify-20260628 | DEFERRED | crates/forge_infra/src/forge_infra.rs, crates/forge_infra/src/lib.rs, crates/forge_infra/src/mcp_client.rs, crates/forge_infra/src/resilience.rs, crates/forge_repo/src/conversation/conversation_repo.rs, crates/forge_repo/src/database/pool.rs |
| 10 | feat/p2-observability-20260628 | DEFERRED | crates/forge_app/src/agent.rs, crates/forge_app/src/agent_executor.rs, crates/forge_app/src/orch.rs, crates/forge_app/src/tool_executor.rs, crates/forge_app/src/tool_registry.rs, crates/forge_domain/src/lib.rs |
| 11 | fix/p2-async-lifecycle-20260628 | DEFERRED | Cargo.lock, crates/forge3d/Cargo.toml, crates/forge3d/src/server.rs, crates/forge_api/src/forge_api.rs |
| 12 | chore/gitignore-151 | DEFERRED | .github/workflows/helios-bot.yml, Cargo.toml, crates/forge_e2e/src/lib.rs, crates/forge_sandbox/{Cargo.toml, src/backend.rs, src/config.rs, src/disabled.rs, src/linux.rs, src/macos.rs, src/tests.rs}, crates/helios-bot/{Cargo.toml, src/agent.rs, src/cli.rs, src/github.rs, src/webhook.rs} |
| 13 | feat/p4-intent-pruning-2026-06-26 | DEFERRED | crates/forge_domain/src/{intent.rs, lib.rs, repo.rs}, crates/forge_repo/src/conversation/{conversation_record.rs, conversation_repo.rs, intent.rs, mod.rs}, crates/forge_repo/src/database/schema.rs, crates/forge_repo/src/forge_repo.rs |
| 14 | repair/pr238-conversation-record-lints-20260904 | DEFERRED | crates/forge_app/src/{agent_executor.rs, orch.rs, orch_spec/orch_runner.rs, orch_spec/orch_setup.rs}, crates/forge_domain/src/result_stream_ext.rs, crates/forge_main/src/{cli.rs, ui.rs}, crates/forge_repo/src/conversation/{conversation_record.rs, conversation_repo.rs}, crates/forge_repo/src/database/pool.rs, crates/forge_repo/src/provider/provider.json, install.sh |
| 15 | docs/forgecode-sladge-current | DEFERRED | README.md |
| 16 | docs/forgecode-sladge-pull-current | DEFERRED | README.md |
| 17 | fix/ci-precommit-clippy-20260820 | DEFERRED | .github/workflows/slo-monitor.yml, .pre-commit-config.yaml, Makefile, mutants.toml |
| 18 | renames/helioslite | DEFERRED | .github/branch-protection.main.json, .github/workflows/fuzz.yml, .github/workflows/helios-lite-nightly.yml, Cargo.toml, README.md, apps/landing-helioslite/package.json, crates/forge_main/{Cargo.toml, src/ui.rs, src/update.rs}, crates/forge_repo/src/provider/{provider.json, provider_repo.rs}, crates/forge_tracker/src/log.rs, docs/RENAMES-STRATEGY.md, docs/UPDATE-STRATEGY.md, fuzz/Cargo.toml, install.ps1, install.sh, mutants.toml, packaging/chocolatey/helioslite.nuspec, packaging/chocolatey/tools/chocolateyinstall.ps1, packaging/homebrew/helioslite.rb, user-scorecard.json |

## Why nothing landed, and what would

Landing these requires either (a) rebasing each branch onto current `main` and resolving its
source conflicts by a human/owner, or (b) accepting wholesale-take-theirs for the differing files
(a policy change: not hand-merge, not mechanical — a full file takeover). Neither is permitted by
the spec's conflict policy, so every branch is recorded DEFERRED rather than force-merged.
