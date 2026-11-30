# Absorption Manifest — PhenoCompose

## Source

- **Repository:** `KooshaPari/PhenoTooling` (archived)
- **Revision:** `2feccc2f5b12c77785dda7960f7c31d25baf4e54` (`origin/main`)
- **Path:** `PhenoCompose/`
- **Absorbed:** 2026-11-08

## Target

Two destinations, because the source is two different kinds of thing.

**Buildable crates** (16) were absorbed earlier under commit `35fe8a24` as workspace members:

```
crates/pheno-compose-agentctl                 crates/pheno-compose-port-composer
crates/pheno-compose-apple-container-adapter  crates/pheno-compose-port-di
crates/pheno-compose-bindings                 crates/pheno-compose-port-publisher
crates/pheno-compose-i18n                     crates/pheno-compose-port-runtime
crates/pheno-compose-pheno-config             crates/pheno-compose-port-secret
crates/pheno-compose-phenocompose-cli         crates/pheno-compose-port-types
crates/pheno-compose-plugin-api               crates/pheno-compose-secret-file-adapter
crates/pheno-compose-plugin-sample            crates/pheno-compose-wslc-adapter
```

**Non-crate remainder** — the 41 enumerated files below — is copied here byte-for-byte, under
`docs/absorbed-from-PhenoCompose/`, with paths relative to `PhenoCompose/`. It is archival: not a workspace member,
not wired into any build. This is a **curated subset**, not a verbatim copy of `PhenoCompose/`: 5 further source
files in that directory were not copied (see Last-Resort-Exceptions).

| Area | Files | Why archival |
|---|---:|---|
| `mobile/{android-monitor,ios-shell,macos-shell}` | 6 | needs Android / Xcode / macOS app targets |
| `windows/scm-service` | 3 | needs a Windows service host |
| `ports` | 6 | orchestrator + helm/argocd adapters |
| `pheno-compose-driver` | 4 | config/error/instance/lib |
| `packages/{integration,pheno-config,pheno-errors,pheno-tracing}` | 7 | TypeScript packages with their own vitest config |
| `internal`, `nanovms` | 5 | Go internals + cgo shim |
| `benches`, `fuzz`, `tools` | 9 | bench/fuzz/release-notes/update targets |
| `bindings` | 1 | Python cross-platform build script |

## Status

**Absorbed.** The 41 files were selected by an exact test — present on `PhenoTooling origin/main`, absent from
**every object** in `PhenoShared`'s history (`rev-list --objects --all`), source-code extension — and written
byte-for-byte from the recorded revision.

This was once believed to be the only group in the whole absorption sweep with no repo and no local byte-identical
copy, i.e. the single real point of loss. That no longer holds: the live `KooshaPari/PhenoTooling@origin/main`
retains `PhenoCompose/`, so even this group is recoverable by path (see Last-Resort-Exceptions).

## Last-Resort-Exceptions

`src/helios_bench/`-style merge was **not** attempted: these are platform shells and tooling, not benchmarks or
libraries, so there is no counterpart to merge with.

Nothing in the 41-file enumerated set was dropped. **Five source files in `PhenoCompose/` fell outside that
enumeration and were not copied**, so this directory is not a verbatim copy: `bindings/rust-ffi/build.rs` and
`bindings/rust-ffi/src/lib.rs` (real Rust source), plus `playwright.config.ts`, `scripts/scorecard_ci.py` and
`vitest.config.ts` (the last three are already present elsewhere in this repo's tree).

**Where the omitted files live:** all five are byte-identical and reachable at
`KooshaPari/PhenoTooling@origin/main:PhenoCompose/` — the one-hop place to recover any of them. No content is lost.

If any component later becomes live, it needs its own repo and toolchain; keeping it here is preservation, not
adoption.

## Restore-Command

```bash
git clone https://github.com/KooshaPari/PhenoTooling.git
git -C PhenoTooling checkout 2feccc2f5b12c77785dda7960f7c31d25baf4e54
cp -a PhenoTooling/PhenoCompose/. docs/absorbed-from-PhenoCompose/
```

Or, offline, from the only full backup:

```bash
git clone /Users/kooshapari/Exports/backups/PhenoTooling-20261104-2359-with-sweep.bundle PhenoTooling-restored
```
