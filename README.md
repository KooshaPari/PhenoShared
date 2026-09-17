# PhenoApps — Sunset Shelf

**PhenoApps is a read-only archive repository that preserves retired, paused, and superseded Phenotype application/monorepo snapshots and points consumers to their canonical successors.**

This is **not an active development workspace**. It is a "sunset shelf": a single, clearly-labelled place where frozen repository state is retained for provenance and historical reference, so that no one mistakes an old tree for a live one.

| | |
|---|---|
| **GitHub** | [`KooshaPari/PhenoApps`](https://github.com/KooshaPari/PhenoApps) (private) |
| **Default branch** | `apps-extract` |
| **Status** | Archive / read-only — no active work |
| **Contents** | Two archive subdirectories, nothing else |
| **Archive root** | `archive/` |

> **Do not open pull requests that add source code, build artifacts, or new features here.**
> This repository exists to *not* be worked in. See [Usage](#usage) and [Retiring a Repo to This Shelf](#retiring-a-repo-to-this-shelf).

---

## Why this repository exists

Retired repositories cannot simply be deleted without losing history, decisions, and audit trails. Leaving them in place, however, makes it easy for a reader (human or agent) to assume they are active. PhenoApps resolves that tension:

1. **Preserve history** — frozen snapshots and git history of retired repos stay accessible.
2. **Redirect consumers** — each entry names the canonical repo that superseded it.
3. **Avoid confusion** — the shelf is explicitly marked archived, and every entry carries a status.

---

## Archive inventory

| Archived entry | Status | Contents | Canonical successor |
|---|---|---|---|
| [`archive/PhenoInfra/`](archive/PhenoInfra/) | Frozen snapshot | Full pre-migration state of the `phenotype-infra` consolidation monorepo (~1,700 files) | [`KooshaPari/PhenoInfra`](https://github.com/KooshaPari/PhenoInfra) — public; itself now archived |
| [`archive/FocalPoint/`](archive/FocalPoint/) | Empty placeholder | No files (placeholder directory only) | [`KooshaPari/zz-pause-inc-FocalPoint`](https://github.com/KooshaPari/zz-pause-inc-FocalPoint) — "Paused: project management UI" |

Total shelf size: ~1,900 files / ~29 MB (excluding `.git`).

---

## `archive/PhenoInfra/` — frozen consolidation monorepo

`archive/PhenoInfra/` preserves the `phenotype-infra` monorepo exactly as it stood before migration. It is a **polyglot Rust + TypeScript + Go + HCL** workspace that consolidated three previously separate repositories and later absorbed the `phenotype-infrakit` crate family.

### Origin and lineage

The archived `README.md` records the consolidation wave that created it (**L1-Alpha**, Compute/Infra + Observability Consolidation):

| Component | Original source | Language | Role |
|---|---|---|---|
| `nanovms-core` | `nanovms` | Go | 3-tier isolation (WASM / gVisor / Firecracker) |
| `nvms-ffi` | `PhenoCompose/bindings/rust-ffi` | Rust | `extern "C"` FFI bindings |
| `pheno-compose` | `PhenoCompose/pheno-compose-driver` | Rust | High-level Rust driver |
| `byteport` | `BytePort` | Svelte/TS | Infra tooling UI |

Per `_archived/README.md` and `Cargo.toml`, the four absorbed components were later themselves retired as duplicates (REP-080 / ADR-015) and moved to `archive/PhenoInfra/_archived/`, leaving the workspace scope as *IaC + shared infra only*.

### Directory map

```
archive/PhenoInfra/
├── Cargo.toml              # Rust workspace root (resolver=2)
├── crates/                 # pheno-config (shared configuration)
├── infrakit/               # phenotype-infrakit — 28-crate infra toolkit (v0.1.0)
│   └── crates/             #   event-sourcing, cache-adapter, policy-engine, state-machine, …
├── iac/                    # Infrastructure-as-code root (Rust ops crates + Terraform + Ansible)
│   ├── terraform/          #   aws, cloudflare, gcp, oci, tailscale providers
│   ├── ansible/            #   convergence playbooks (Forgejo, Vaultwarden, Woodpecker, Tailscale)
│   ├── oci-lottery/        #   OCI A1.Flex capacity-lottery daemon (replaces shell loops)
│   ├── oci-post-acquire/   #   post-acquire hook orchestrator
│   ├── tailscale-keygen/   #   ephemeral pre-authorized key minting
│   ├── landing-bootstrap/  #   per-node landing/handoff page generator
│   └── observability/      #   observability scaffolding
├── docs/                   # 44 documentation sections (see Docs map below)
├── sites/                  # 13 product landing sites
├── packages/               # 6 Bun workspace packages (VitePress federation hub "phenodocs")
├── benches/ benchmarks/ fuzz/ libs/ configs/ scripts/ findings/
├── _archived/              # retired duplicate crates (byteport, nanovms-core, nvms-ffi, pheno-compose)
├── ADR.md ADRS.md          # architecture decision records
├── CHARTER.md PRD.md PLAN.md DESIGN.md FUNCTIONAL_REQUIREMENTS.md
├── A-01…A-10_VALIDATION.md # bootstrap validation artifacts
└── CHANGELOG.md CONTRIBUTING.md SECURITY.md DOCUMENTATION_SYSTEM_HANDBOOK.md
```

### Rust workspace

`Cargo.toml` declares `resolver = "2"` and a workspace of shared crates:

- `crates/pheno-config` — shared configuration.
- `tests` — cross-crate integration tests.
- **28 `infrakit/crates/phenotype-*` crates**, including `phenotype-event-sourcing`, `phenotype-cache-adapter`, `phenotype-policy-engine`, `phenotype-state-machine`, `phenotype-crypto`, `phenotype-errors`, `phenotype-observability`, `phenotype-mcp`, `phenotype-telemetry`, `phenotype-validation`, and more.
- Workspace metadata: `version = "0.1.0"`, `edition = "2021"`, `rust-version = "1.75"`, `license = "MIT OR Apache-2.0"`, `publish = false`.

The `infrakit/` toolkit (`VERSION` = `0.1.0`) is described in its own README as "generic, domain-agnostic crates for event sourcing, caching, policy evaluation, and state machine management."

### Infrastructure-as-code

`iac/README.md` defines the operational model: Terraform and Ansible remain canonical for declarative state, while persistent loops and daemons live in Rust. It documents four operational crates (`oci-lottery`, `oci-post-acquire`, `tailscale-keygen`, `landing-bootstrap`), per-provider Terraform modules under `terraform/`, and the Day-1 bring-up runbook at `docs/runbooks/day1-oci-first-light.md`.

### Landing sites and packages

- `sites/` holds 13 VitePress landing sites: `byterail`, `helioslab`, `melosviz`, `phenoai`, `phenokits`, `phenolab`, `portage`, `projects`, `researchledger`, `sharecli`, `tasken`, `thegent`, `tracera`.
- `packages/` holds 6 Bun workspace packages (`auth`, `design-tokens`, `docs`, `github-fetcher`, `site-base`, `ui`) behind the `phenodocs` VitePress federation hub (`package.json`, Bun `1.3.10`, Node ≥20).

### Bootstrap validation artifacts

`A-01_VALIDATION.md` … `A-10_VALIDATION.md` (plus `A-05_KNOWN_ISSUES.md`) record the dated pass/fail checklists used when the monorepo shell was created (e.g. `A-01`, dated 2026-06-23, verifies workspace files, `crates/`, `tools/`, `docs/adr|specs|governance|audit`, and an initial commit).

### Docs map

`archive/PhenoInfra/docs/` contains 44 sections. Principal entry points:

| Path | Purpose |
|---|---|
| `docs/README.md`, `docs/TOC.md` | Documentation index / table of contents |
| `docs/adr/`, `docs/decisions/` | Architecture Decision Records (e.g. `0001-hybrid-compute-mesh`, `0004-tailscale-as-control-plane`) |
| `docs/governance/`, `docs/security/`, `docs/grades/` | Policy, security, and scorecards |
| `docs/operations/`, `docs/runbooks/` | Operations guides and runbooks |
| `docs/specs/`, `docs/intent/`, `docs/planning/`, `docs/roadmap/` | Specifications and planning |
| `docs/absorbed-from/` | Disposition notes for repos absorbed into the platform layer |
| `docs/ABSORPTION_INDEX.md`, `docs/CONSOLIDATION.md` | Absorption and consolidation records |
| `docs/GLOBAL_HANDBOOK.md` | Pinned Phenotype Global Handbook |
| `docs/sessions/` | Session work logs |

### `_archived/` duplicate crates

| Archived crate | Files | Canonical source |
|---|---|---|
| `byteport/` | ~530 | `BytePort` repo |
| `nanovms-core/` | ~92 | `nanovms` repo |
| `nvms-ffi/` | ~3 | `PhenoCompose` repo |
| `pheno-compose/` | ~6 | `PhenoCompose` repo |

Retained for historical reference only; `_archived/README.md` states "Do not add new code here."

---

## Usage

**This repository is read-only. Do not develop here.** Intended uses:

```bash
# Clone the shelf (read-only inspection)
git clone https://github.com/KooshaPari/PhenoApps.git
cd PhenoApps

# Confirm what is archived and where it came from
git log --oneline
find archive -maxdepth 2 -type d | sort

# Read the pre-migration monorepo state
cat archive/PhenoInfra/README.md
cat archive/PhenoInfra/Cargo.toml
cat archive/PhenoInfra/_archived/README.md

# Read historical decisions and validations
cat archive/PhenoInfra/ADR.md
cat archive/PhenoInfra/A-01_VALIDATION.md

# Read absorption / consolidation records
cat archive/PhenoInfra/docs/ABSORPTION_INDEX.md
cat archive/PhenoInfra/docs/CONSOLIDATION.md
```

If you need to *change* something:

- Extend the compute/infra monorepo → use [`KooshaPari/PhenoInfra`](https://github.com/KooshaPari/PhenoInfra).
- Add a new application → create a new repository under the `KooshaPari` org following the current pattern.
- Reference old validation evidence → read `archive/PhenoInfra/A-*_VALIDATION.md`.

---

## Retiring a Repo to This Shelf

1. Ensure the canonical successor repository exists and is populated.
2. Create an archive subdirectory: `archive/<repo-name>/`.
3. Copy the frozen state (snapshot, key docs, manifests) into it.
4. Add a row to the [archive inventory](#archive-inventory) table (status, contents, canonical successor).
5. Update the successor repo's README to point here for history.
6. Commit only the archive changes, using the repository commit convention below.

---

## Commit convention

Commits to this repository carry transaction-ledger trailers:

```
docs(sunset-shelf): <description>

tx-agent:     jcode
tx-validated: manual
```

---

## License

Archived contents retain their original licenses. The `archive/PhenoInfra/` snapshot ships its own `LICENSE`, `LICENSE-APACHE`, and `LICENSE-MIT` files (workspace SPDX: `MIT OR Apache-2.0`). Consult the individual archived subdirectories for the license that applies to each tree.

---

## Provenance

Repository identity, inventory, and both archived entries were observed on **2026-09-17** directly from the local working tree (`~/CodeProjects/Phenotype/repos/PhenoApps`) and the GitHub CLI (`gh repo view KooshaPari/PhenoApps`). Counts describe the archive at that date and will not change unless the shelf is extended.

<!-- AI-DD-META:START -->
<!-- This repository is a read-only sunset shelf for retired Phenotype repos. -->
<!-- It preserves frozen snapshots; it does not host active development. -->
<!-- AI-DD-META:END -->
