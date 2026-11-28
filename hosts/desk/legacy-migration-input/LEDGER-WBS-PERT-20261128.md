# Legacy Herdr Retirement — WBS / PERT-DAG Ledger and Intent Ledger

**Artifact of record.** Companion to `RETIREMENT-REPORT-20261128.md`.
**Program:** retire legacy Herdr on Desk / Mac / NixOS without disturbing HC.
**Window:** 2026-11-25 23:26 (directive) → 2026-11-28 03:05 (this ledger).
**Ledger format:** stable IDs, explicit dependency edges, critical path marked `*`, every node
carries Status + Evidence. Status vocabulary: `DONE / DONE-PARTIAL / OPEN / BLOCKED`.

---

## 1. WBS (work breakdown structure)

### P1 — Preservation (durable store of record)
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P1.1 | Capture Desk residue tree from live Temp | DONE | `RESIDUE_LIVE_COUNTS files=161 dirs=46 reparse_points=0` |
| P1.2 | Build byte-exact manifest | DONE | manifest 47,107 B, sha256 `03756206…0416a`; total 942,337 B |
| P1.3 | Preserve the task-backup XMLs and removal manifest | DONE | commit `51dd829` |
| P1.4 | Commit residue content as text blobs | DONE | commit `78bb154` |
| P1.5 | Push branch to private GitHub | DONE | `chore/legacy-preservation-20261126` |

### P2 — Removal (approved Desk artifacts only)
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P2.1 | `.herdr` (8 files, 29,142,134 B) | DONE | post-delete `Test-Path` False |
| P2.2 | `herdr-lifecycle\server-hidden.vbs` (159 B) | DONE | sha256 `2cf126ed…cf7c35` on record; absent |
| P2.3 | Expanded targets: `herdr-facade-*.xml`, `HerdrServerMedium-*.xml`, `Programs\Herdr` | DONE | tombstone-expanded-removal; all four ABSENT probes |
| P2.4 | Residue tree, gated delete | DONE | `files=161 bytes=942337 manifest_match=True` → `exists_after=False` @ 15:52:48.567Z |

### P3 — Preservation verification
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P3.1 | Re-fetch all 161 blobs from GitHub post-deletion | DONE | 161/161 fetched |
| P3.2 | Decode + re-hash each blob | DONE | all matched pre-delete hashes |
| P3.3 | Confirm manifest total | DONE | 942,337 B, validator entry 812,032 + other 160 = 130,305 |

### P4 — Forensics (the contested surface)
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P4.1 | `\StartHerdrApp` task file identity | DONE | 3,752 B, sha256 `32736ecb…f50309`, created==written 23:34:40.597 local |
| P4.2 | 23:38:49 fire attribution | DONE-PARTIAL | structurally impossible to attribute (see P4.4) |
| P4.3 | Task-registration census | DONE | no herdr-named task file under `System32\Tasks`; count 0 |
| P4.4 | Event-log capability audit | DONE | TaskScheduler/Operational disabled, 0 events ever; Security inaccessible; 4104 oldest 11-26T08:17 |
| P4.5 | Self-update hypothesis test | DONE (REFUTED) | herdr-app 4 files/0 dirs; herdr-core newest write 11-22 15:09; 0 hits in 23:20–23:50 window |
| P4.6 | Writer-class determination | DONE | RegistrationInfo has no `<Date>/<Author>/<Source>` ⇒ PowerShell `Register-ScheduledTask` |
| P4.7 | step-8 stdout hunt (did legacy tasks pre-exist) | DONE (absent) | 0 transcript entries in the 3 archives; absent in scratch+Temp logs |
| P4.8 | `.update.lock` / `.old-*` location | DONE | in `herdr-core`, 2026-11-22 15:09 — not in `herdr-app`; earlier attribution corrected |

### P5 — Archive content gate
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P5.1 | Enumerate Mac archive members | DONE | 39,444 entries; 37,577 regular; 30 symlinks; 208,612,566 B uncompressed |
| P5.2 | Search for `herdr-validator.exe` | DONE (absent) | 0 name hits, 0 at exact 812,032 B |
| P5.3 | Search for privileged C# writer | DONE (absent) | 0 `.cs`, 0 at 1,343 B, 0 SDDL/`Write(string path, byte[])` |
| P5.4 | Binary-member inventory | DONE | Mac: 8 binaries / 12,713,597 B; NixOS: `herdr-annotate.exe` 1,058,288 B + 1 |
| P5.5 | Commit decision | DONE | archives WITHHELD (not text-only compliant); `ARCHIVES.md` text manifest retained |

### P6 — PhenoRegistry tombstones
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P6.1 | Author Desk-removal tombstone | DONE | `registry/tombstones/20261127-herdr-legacy-desk-removal.md`, 72 lines |
| P6.2 | Commit on a branch, not main | DONE | commit `48f92290c` |
| P6.3 | Push + verify | DONE | `chore/tombstone-herdr-legacy-20261127` = `48f92290c` |
| P6.4 | Restore `main` upstream after `-u` side effect | DONE | `main@{upstream}` = `origin/main` |

### P7 — Reporting
| ID | Task | Status | Evidence |
| --- | --- | --- | --- |
| P7.1 | Correct the three false claims | DONE | README tightened to ABSENT NOW / NOT FOUND / UNRECORDED / PROHIBITED |
| P7.2 | Credential-gate wording reconciliation | DONE | 22 files / 80 occurrences, one false-positive class |
| P7.3 | Final PROVEN/HYPOTHESIS/UNKNOWN report | DONE | `RETIREMENT-REPORT-20261128.md`, 8 explicit unknowns |
| P7.4 | Commit + push report | DONE | `be24d8c` == remote |

### P8 — Deferred (needs authorization)
| ID | Task | Status | Why deferred |
| --- | --- | --- | --- |
| P8.1 | NixOS: GC-rooted 0.9.5 binary + 17 dead sockets + 2 `/tmp` fixture dirs | OPEN | cross-host destructive change; needs contention + approval |
| P8.2 | Mac: dangling `/opt/homebrew/bin/herdr` symlink | OPEN | cross-host change |
| P8.3 | C: relocation (494.9 GB free < 500 GB threshold) | OPEN | relocation plan needs authorization |

---

## 2. PERT / DAG

Edges are `A → B` meaning B cannot start until A completes. `*` = critical path.

```
P1.1* → P1.2* → P1.3* ─┐
                       ├→ P1.4* → P1.5* ─┐
                       │                  │
                       │      P1.1 ───────┴→ P2.4 (gated on manifest from P1.2)
                       │
                       ├→ P2.1 ─┐
                       ├→ P2.2 ─┼→ P2.3 ─┐
                       │        │        │
P1.5* ────────────────┴────────┴────────┴→ P3.1* → P3.2* → P3.3* ─┐
                                                                    │
  P4.1 ─┬→ P4.6                                                     │
  P4.4 ─┴→ P4.2 (attribution blocked by P4.4 outcome)               │
  P4.3 → P4.7                                                       │
  P4.8 → P4.5 (corrects earlier attribution)                        │
  P5.1 → P5.2, P5.3 → P5.4 → P5.5                                   │
  P6.1 → P6.2 → P6.3 → P6.4                                         │
                                                                    │
  P3.3*, P4.*, P5.5, P6.3 ─────────────────────────────────────────→ P7.1 → P7.2 → P7.3* → P7.4*
                                                                                         ↓
                                                                          P8.1 / P8.2 / P8.3 (gated on approval)
```

### Critical path
`P1.1 → P1.2 → P1.3 → P1.4 → P1.5 → P2.4 → P3.1 → P3.2 → P3.3 → P7.3 → P7.4`
i.e. **capture → manifest → preserve → gate-delete → verify by re-fetch → report → push.**

Rationale: this is the only chain where a failure means irreversible data loss. Every other
branch (forensics P4, archive gate P5, registry P6) can be redone from preserved artifacts, so
none of them sits on the critical path. That is the point of doing P1 before P2.

### Observed latencies (wall clock, where recorded)
| Node | Start → End | Note |
| --- | --- | --- |
| P1.5 → P2.4 | 23:29 → 15:52:48Z next day | archives written at 23:29/23:33/23:36, gated delete after |
| P4.4 | single probe | channel state read; conclusive |
| P4.5 | one directory enumeration | refuted in one measurement |
| P5.x | ~29 min lane | 39,444-member tar traversal |
| P6.3 | 216 s | PhenoRegistry push (large repo, 96 MB blob warnings) |

### Slack
- P4 and P5 are fully parallel with no downstream coupling until P7. Total float = time from
  their start to P7 start. Both could have been dropped entirely and the report would still be
  correct, only thinner.

---

## 3. Intent / prompt ledger (chronological)

Each entry: **intent** → what was actually executed → outcome class.

| # | Intent | Executed | Outcome |
| --- | --- | --- | --- |
| I1 | Retire legacy Herdr; preserve migration inputs in GitHub | P1, P2, P3 | DONE, verified by re-fetch |
| I2 | Preserve HC and the `\StartHerdrApp` successor untouched | no HC writes; task hash recorded | DONE |
| I3 | Publish accurate PhenoRegistry tombstones | P6 | DONE |
| I4 | Produce PROVEN/HYPOTHESIS/UNKNOWN report with explicit unknown count | P7.3 | DONE, 8 unknowns |
| I5 | "Continue autonomously, keep the plan current" | swarm coordination across 16 lanes, 3 reloads | DONE |
| I6 | "These archives: policy-compliant as-is?" | P5 | ANSWERED: no — binaries present; withheld |
| I7 | Investigate the 23:34:40 `\StartHerdrApp` write | P4.1, P4.6, P4.5 | CLASS proven, IDENTITY unknown |
| I8 | Peer challenge: "the removal script rewrote the task" | checked line 65/67/77 | REFUTED; claim retracted |
| I9 | Peer challenge: "scoping defect / wildcard sweep" | script is 6 exact names, read-only wildcard at line 77 | FRAMING DROPPED |
| I10 | Peer hypothesis: self-update | P4.5 | REFUTED |
| I11 | Peer test: RegistrationInfo `<Date>` discriminator | P4.6 | `<Date>` absent ⇒ PowerShell writer class |
| I12 | Peer correction: I inherited a PROVEN marker without checking | accepted | Method rule adopted |
| I13 | "Walk me through WBS/PERT-DAG ledger + intent ledger" | this document | DONE |
| I14 | "Set a 15m heartbeat, cockpit-style tick" | `sched_fa55ad68` | ARMED |

### Retractions ledger (claims removed, not silently fixed)
| Claim | Status | Reason |
| --- | --- | --- |
| "removal script rewrote `\StartHerdrApp`" | RETRACTED | script never writes/registers tasks |
| "legacy tasks were never registered" | RETRACTED | line 65 DOES list both; pre-existence UNKNOWN |
| "archive is Mac-only" | RETRACTED | 3 hash-identical copies on Desk C:/E:/Mac |
| "self-update explains 23:34:40" | SUPERSEDED | directory enumeration refutes |
| "README says tasks were removed" (false) | SOFTENED to UNSUPPORTED | working tree already said "already absent" |

---

## 4. Remainder to closure

### Blocker-free, mine to do
- Keep the 15m heartbeat re-armed and emit cockpit ticks until told to stop.

### Needs operator authorization (do not start unprompted)
- **A1.** NixOS residue: GC-unroot + remove `/nix/store` 0.9.5 (`31,268,176` B, 5 GC roots
  `profile-15..19-link`), delete 17 dead `herdr.sock`, remove 2 empty `/tmp` fixture dirs.
- **A2.** Mac residue: remove dangling `/opt/homebrew/bin/herdr` symlink, HC-era plugin dir,
  stale HC socket.
- **A3.** C: relocation (494,926,233,600 B free, below the 500,000,000,000 B threshold).

### Genuine unknowns that closure cannot remove (8)
U1 registrant identity · U2 legacy-task pre-existence · U3 validator absence beyond 3 scopes ·
U4 five task-XML pre-removal baseline · U5 NixOS declaration root cause · U6 `--version`
invocation details · U7 two incomplete sweeps · U8 removal of three already-absent task XMLs.

### Residual risk after closure
- TaskScheduler/Operational remains DISABLED. Until enabled, any future task-registration
  incident on this host is unattributable by construction. This is the one item worth fixing
  even though it is not part of the retirement.
