# PhenoApps — Sunset Shelf

**PhenoApps is an archive repository for retired, paused, and archived Phenotype application repos.**

This is **not an active development workspace**. It serves as a "sunset shelf" — preserving the history and artifacts of repos that have been migrated, retired, or superseded, while redirecting live work to their canonical locations.

---

## Archive Inventory

| Archived Repo | Status | Contents | Canonical Location |
|---------------|--------|----------|-------------------|
| **FocalPoint** | Empty placeholder | `/archive/FocalPoint/` contains no files (placeholder only) | N/A — never published |
| **PhenoInfra (legacy)** | Frozen snapshot | `/archive/PhenoInfra/` — complete monorepo state before migration to [KooshaPari/PhenoInfra](https://github.com/KooshaPari/PhenoInfra) | [KooshaPari/PhenoInfra](https://github.com/KooshaPari/PhenoInfra) |

### PhenoInfra Legacy Archive Contents

The `/archive/PhenoInfra/` directory preserves the pre-migration state of the PhenoInfra monorepo, including:

- Validation artifacts (`A-01_VALIDATION.md` through `A-10_VALIDATION.md`)
- Architecture Decision Records (`ADR.md`, `ADRS.md`)
- `ARCHITECTURE.md` — system architecture at archive time
- Cargo workspace with all crates (`benches/`, `benchmarks/`, etc.)
- Agent configuration (`agents.lock`, `agents.toml`)
- Security configuration (`axe-config.ts`)

This snapshot is **read-only**. All live development happens in [KooshaPari/PhenoInfra](https://github.com/KooshaPari/PhenoInfra).

---

## Purpose

1. **Preserve history** — Git history and artifact snapshots of retired repos
2. **Redirect consumers** — Clear pointers to canonical active repos
3. **Avoid confusion** — Explicitly mark what is archived vs active

---

## Usage

**Do not work in this repo.** If you need to:
- Extend PhenoInfra → Go to [KooshaPari/PhenoInfra](https://github.com/KooshaPari/PhenoInfra)
- Add new apps → Create new repos under the KooshaPari org following the current pattern
- Reference old validation → Read `/archive/PhenoInfra/A-*_VALIDATION.md`

---

## Retiring a Repo to This Shelf

1. Ensure the canonical repo is created and populated
2. Create an archive subdirectory: `archive/<repo-name>/`
3. Copy the frozen state (git snapshot, key docs) into it
4. Add an entry to the inventory table above
5. Update the canonical repo's README to point here for history
5. Commit with `tx-agent: jcode` and `tx-validated: manual`

---

## License

Archived contents retain their original licenses. See individual archived subdirectories for license files.

---

<!-- AI-DD-META:START -->
<!-- This repository is a sunset shelf for retired Phenotype repos. -->
<!-- AI-DD-META:END -->
