# PhenoApps — Deep Audit (2026-10-17, read-only)

## IDENTITY
Repository `KooshaPari/PhenoApps` (id `1272990345`), default branch `apps-extract`, HEAD `c053113` ("docs(sunset-shelf): expand README to comprehensive archive reference", 2026-10-14). Single-owner, archive-shelf role.

## INTENT
Per `AGENT-PROMPT.md` lines 6-9 and `DOSSIER.md` lines 5-8: a "bounded application collection" where each app stays independently understandable/buildable/usable under collection custody. README.md line 3 ("Sunset Shelf") reframes the role to a read-only archive of retired Phenotype application/monorepo snapshots that preserves history and redirects consumers to canonical successors.

## CURRENT STATE
Local clone HEAD `c053113` matches the apps-extract tip; working tree clean apart from `docs/` (untracked session folder, agent scratch only). Top-level tree: `README.md` (210 lines) + `archive/` + `docs/sessions/`. **No source code, no build artifacts, no CI, no tests at the repo root** — by design. STATE.md (`phenotype-registry/docs/.../STATE.md`) snapshot is from 2026-09-16 (pre-shelf-conversion) and is stale relative to the 2026-10-14 README rewrite; the docs-3 dossier mirrors that stale framing.

## CODE REALITY
- `README.md:3` — explicit "Sunset Shelf — read-only archive, not an active workspace."
- `README.md:13-15` — declares `Default branch: apps-extract`, `Status: Archive / read-only`, `Contents: Two archive subdirectories, nothing else`.
- `archive/PhenoInfra/` — frozen ~1,700-file pre-migration monorepo snapshot, internally polyglot (Rust + TS + Go + HCL); itself wraps a further `_archived/` of retired duplicate crates (byteport, nanovms-core, nvms-ffi, pheno-compose) per `README.md:56`.
- `archive/FocalPoint/` — **empty placeholder directory** (`README.md:35`: "Empty placeholder | No files (placeholder directory only)" → successor `KooshaPari/zz-pause-inc-FocalPoint`). This is the only literal "stub" in the repo.
- `docs/sessions/` — single session folder `2026-10-14-all-projs-polish` (the shelf-conversion authoring session); untracked, no committed docs.
- No `Cargo.toml`, no `package.json`, no `pyproject.toml`, no `Makefile`, no `.github/workflows/` at root → no runnable build surface; the only executable reference is `README.md:152-153` (`cat archive/PhenoInfra/{README.md,Cargo.toml}`) for inspection of the frozen snapshot.

## STUB/MOCK/MVP-LAZINESS INVENTORY
- `archive/FocalPoint/` — intentional empty placeholder, NOT a stub in the MVP-laziness sense; it is a deliberate redirect to a paused successor repo. Provenance: `README.md:35`.
- `archive/PhenoInfra/_archived/` — nested archive of retired duplicates; intentional, not laziness. `README.md:56`.
- Registry-side artifacts that are now stale relative to repo reality (audit-side, not source-side): `phenotype-registry/docs/.../STATE.md` (sampled commit predates shelf rewrite), `phenotype-registry/docs/.../DOSSIER.md` line 7 still reads "status: aspirational" (no reflection of sunset-shelf), `phenotype-registry/docs/.../PILOT.json` `status: "PLANNED_NOT_EXECUTED"` (pilot is moot once role = archive shelf).
- No TODO/FIXME/HACK markers in repo-root source — README and the PhenoInfra-internal `AGENTS.md`/`CLAUDE.md` are the only top-level guidance; lazy-stub patterns are absent by construction.

## FWD PATH TO FINISH
1. Update `phenotype-registry/docs/.../STATE.md` to record HEAD `c053113` and the sunset-shelf re-pivot; drop "NetWeave absorption" framing (that observation predates the conversion).
2. Update `phenotype-registry/docs/.../DOSSIER.md` line 5-8 role/status from "aspirational application collection" to "read-only archive shelf", citing `README.md:3-15`.
3. Mark `phenotype-registry/docs/.../PILOT.json` `status` as `MOOT_ROLE_CHANGED` (or equivalent) — pilot scenario (line 9) presumes a runnable app; with both entries archived and one empty, the pilot is no longer the right instrument.
4. Add a one-paragraph "Archive shelf acceptance" section in the dossier stating `archive/PhenoInfra/` + `archive/FocalPoint/` are kept as provenance, NOT migrated, NOT revived.
5. Update `NEXT-ACTIONS.md` to remove any "complete one runnable app" guidance (step 2 of `AGENT-PROMPT.md:18`) — moot now.

## TIME-TO-FINISH ESTIMATE
~45 minutes: 4 registry doc edits (STATE, DOSSIER, PILOT, NEXT-ACTIONS), no source mutation, no PR work needed since audit is read-only and registry-side edits already happen under existing governance. Zero app code to write — the archive state IS the finished product.

## SUNSET/KEEP CALL
**KEEP** — but reclassify from "candidate application collection" to "sunset shelf archive". The 2026-10-14 conversion is a legitimate, well-documented outcome that satisfies the parent's preservation/redirect mandate (`README.md:21-25`). No revival, no migration, no donor movement. PhenoApps does NOT need its own active development chat; the single existing owner-chat suffices for stewardship of the shelf and registry reconciliation.

## CONFIDENCE
High. Local HEAD matches the latest committed tip, working tree is essentially clean, README is comprehensive and self-consistent, both archive entries match their declared successors, and the registry staleness is a documentation delta — not a code or process gap. No blockers; no required secrets; no destructive calls.

## EVIDENCE REVIEWED (read-only, ~10 min)
- Canonical: `phenotype-registry/docs/.../PhenoApps/{AGENT-PROMPT.md, STATE.md, DOSSIER.md, PILOT.json}` — all four read in full; STATE.md is 2026-09-16, predates the 2026-10-14 shelf pivot.
- Local clone: `git rev-parse HEAD` → `c053113`; `git branch --show-current` → `apps-extract`; `git status --short` → `?? docs/` (untracked session-folder scratch only); `git log --oneline -10` and `git ls-tree HEAD` confirm a 3-commit history terminating in the README rewrite; no other branches/refs locally.
- Repo root: `ls` → `README.md (210 lines)`, `archive/`, `docs/sessions/`, `.git/`. No source manifests at root (Cargo.toml / package.json / pyproject.toml / Makefile / .github/workflows absent by design).
- `archive/PhenoInfra/` — ~1,700-file frozen pre-migration monorepo; top-level listing includes its own `Cargo.toml`, `Cargo.lock`, `bun.lock`, `ADRS.md`, `CHARTER.md`, `sites/`, `packages/`, `infrakit/`, `iac/`, `_archived/` (nested dupes), and an `AGENTS.md` / `CLAUDE.md`. Internal snapshot is untouched.
- `archive/FocalPoint/` — empty directory; declared placeholder pointing to `KooshaPari/zz-pause-inc-FocalPoint`.
- `docs/sessions/2026-10-14-all-projs-polish/` — untracked session folder authored during the shelf conversion; not part of the audited HEAD.

## OUTSTANDING NOTES
- `phenotype-registry/docs/.../PhenoApps/CURRENT-STATE.json`, `NEXT-ACTIONS.md`, `PROOF-AND-GRADE.md`, `FEDERATION.md`, `archive/` were NOT opened in this audit pass; per the FWD PATH, NEXT-ACTIONS.md is the highest-leverage follow-up alongside the four named in §FWD PATH.
- No source code, branch, tag, or remote mutation was attempted; the audit is strictly read-only and produced exactly one file: this audit under `~/.jcode/scratch/master-audit-2026-10-17/audits/phenoapps.md`.