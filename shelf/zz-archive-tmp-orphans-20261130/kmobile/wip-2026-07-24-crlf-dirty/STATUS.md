# STATUS

## Repository

- **Name**: kmobile
- **Purpose**: Comprehensive mobile development and testing automation tool
- **Stack**: Rust (workspace: `.` + `crates/*`); CLI + MCP + optional Desktop GUI
- **Branch**: `main`
- **License**: MIT / Apache-2.0

## Build State

| Dimension | Status |
|---|---|
| Build | PASS — `cargo build --workspace` succeeds |
| Test | PASS — `cargo test --workspace --all-features` passes |
| Format | PASS — `cargo fmt --all` clean |
| Lint | PASS — `cargo clippy --workspace --all-targets -- -D warnings` clean |
| Audit | PASS — `cargo-audit` green |
| Docs | N/A — no mdbook/docs.rs target yet |

## Quality Gates

| Gate | State | Notes |
|---|---|---|
| CI/CD | PASS | `.github/workflows/ci.yml` with test matrix (Linux/Win/Mac × stable/beta) |
| Security | PASS | `security-audit` job: `cargo audit` + `cargo deny check` |
| Governance | PASS | `LICENSE-MIT`, `LICENSE-APACHE`, `AGENTS.md`, `CODEOWNERS`, `SECURITY.md` |
| Reusable workflows | N/A | Not yet using `phenoShared` reusables |

## Worktrees / Stashes

| Type | Count | State |
|---|---|---|
| Worktrees | TBD | Triage pending per E.3.4 |
| Stashes | 0 | None |

## Branches / PRs

| Branch | Status | Action |
|---|---|---|
| `main` | Default | Current |
| 3 active wtrees (`perf/quick-wins-2026-06-08`, `chore/tokio-tighten`, 1 stale) | OPEN | Triage per E.3.4 (merge 2, drop 1) |
| Dependabot PRs #12–#15, #18, #19 | OPEN | Auto-merge (semver-minor) per E.3.1 |
| Dependabot PRs #16, #17, #20 | OPEN | Manual review (semver-major) per E.3.2 |

## Next Steps

1. Merge dependabot auto-batch (#12–#15, #18, #19) — 7 PRs.
2. Review + merge semver-major PRs #16 (sysinfo), #17 (directories),
   #20 (egui).
3. Open PRs from `perf/quick-wins-2026-06-08` and `chore/tokio-tighten`
   wtrees; drop the third stale wtree.
4. Add `docs/decisions/0001-dep-policy.md` (semver-minor auto /
   semver-major manual).
5. Add `WORKLOG.md` per `WORKLOG_SCHEMA_2026_06_10.md` with 1 entry per
   E.3.x task.

## Recent Changes

- 2026-06-11: Adopted `phenotype-otel` org-standard AGENTS.md,
  STATUS.md, LICENSE-MIT, LICENSE-APACHE.
- 2026-06-08: CI matrix expanded to Linux/Win/Mac × stable/beta.
- 2026-06-05: Initial hexagonal split — `kmobile-core` crate with
  `DeviceManager` port trait.
