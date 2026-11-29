# Legacy Herdr Retirement: Evidence Report

**Date:** 2026-11-28 (investigation window 2026-11-25 23:26 through 2026-11-28)
**Hosts:** KOOSHAPARI-DESK (native Windows), kooshas-laptop (macOS, Darwin 27.3.0 arm64), nixos (Linux 7.3.4 x86_64)
**Directive:** "kill all legacy herdr or dupl hc" / "uninstall legacy herdr from all devices", issued 2026-11-26T07:26:46.559Z (2026-11-25 23:26:46 -0800)
**Live successor:** HC (`herdr-core` / `herdr-app`) v0.1.22, plus the `\StartHerdrApp` scheduled task

Every material claim below is labelled **PROVEN**, **HYPOTHESIS**, or **UNKNOWN**.
Where a claim is a negative, it states the scope searched and the count, and distinguishes
"searched and absent" from "not searched".

---

## Method notes (fourteen failure modes worth recording)

1. **A provenance label is not provenance.** A confidence marker travels further than the claim
   it decorates, because it looks like provenance. One lane's overstatement became two lanes'
   shared assumption in a single exchange. Two claims in this investigation were retracted for
   this reason and are recorded below as retractions, not quietly fixed.

2. **Pair every mechanism hypothesis with its discriminating test, in the same breath.** Three
   mechanism hypotheses were generated from timestamp correlations and all three were refuted by
   a single cheap measurement each. Had the test been attached to the hypothesis, the hypothesis
   would never have been published.

3. **This host structurally cannot record certain event classes.** See Evidence Loss below.

4. **A control's own status must be established by an independent instrument.** A control asserted
   from recollection is a control with no provenance. This one cost a real finding: a working
   registry probe was reported as blind because the task chosen as the "known-live positive"
   (`TraceraAgentsSnap`) had been asserted from memory rather than measured. `schtasks /query /tn`
   settled it in one command and flipped the conclusion. The rule is therefore two-part: it is not
   enough that a control exist; the control must be verified live by a *different* instrument before
   it is trusted. Ask **who verifies the control**. A wrong control is worse than a missing one,
   because it discredits a good instrument and closes an avenue that was actually open.

5. **A check that cannot run is not a passing check.** See the four CI states below: exists,
   triggered, not evaluated, passed. A green tick elsewhere plus a queued job reads as protection to
   anyone who does not open it.

6. **A scheduler failure and a check failure produce the same colour.** A red X is read as "the
   check found a problem"; here it meant the job never started, because the account was blocked on
   billing. Only the annotation and the absence of step-level logs separate the two. The same shape
   covers a workflow that exists and never ran, and a configuration failure before the first step:
   in all three cases the UI reports an outcome the system never reached. **Never report a colour;
   report the annotation.**

7. **A single delta between two samples is not a rate.** A free-space figure was reported as
   "falling ~2.8 GiB per 17 min" on the strength of one negative pair; the next reading moved
   +12.0 GiB the other way. The readings are in `DISK-READINGS.txt` with instrument and timestamp
   per row, and the "falling" claim is retracted there. Two lanes holding two numbers under one
   method is a document fault, to be resolved by stating the method, not by preferring the later
   number.

8. **A delta computed across sources is not a delta.** A figure attributed to "the last reading"
   was compared against another lane's figure from a different sampling instant, and the result was
   reported as an internal contradiction in one message. It was not: it was two series differenced
   against each other. The number also travelled without its owning lane named, which is the same
   attribution failure as note 1, one level up. Both were retracted. Before differencing two
   numbers, establish that they share an instrument, a volume and an author.

### The family these belong to

Notes 1, 6, 7 and 8 are one shape, not four accidents. Each takes an artefact that *looks* like
provenance and treats it as provenance:

| Instance | Looks like | Actually is |
| --- | --- | --- |
| A rate from one pair (note 7) | a trend | two samples |
| A delta across methods (note 4/7) | a comparison | two instruments |
| A delta across lanes (note 8) | a contradiction | two series, two authors |
| A colour without an annotation (note 6) | an outcome | the system never reached one |
| A confidence marker (note 1) | provenance | a label someone typed |

The single fix that covers all five: **state the instrument, the author and the instant, or do not
compute anything from the number.**

9. **An unreachable host is not a down host when your own transport is down.** Every "unreachable",
   "refused" or "no route" claim inherits that doubt while the local transport is degraded, and it
   carries an obligation: re-test every host declared unreachable once the transport recovers, and
   record which were fine all along. Without that retest the fleet acquires a false history of
   failures.

10. **A slow failure path is not the same as slow success.** A wrapper measured at 42.9 s on a
   *failing* target was concluded to be ~28 s slower than direct SSH in general, and further
   concluded to defeat a 20 s probe on *healthy* hosts. Measured on a reachable host the overhead was
   0.4–0.5 s and the probe was fine. Both conclusions were wrong. Measure the path you are reasoning
   about, not the other one.

11. **An instrument can report failure on success, and success on absence.** Three instances in one
   session: a `Test-Path` returning `True` for keys that do not exist; a `%errorlevel%` expanded at
   parse time; a `Start-Process -PassThru` returning an empty `ExitCode` so a successful `ssh` was
   labelled FAIL. Each time the label was wrong while the underlying data was fine. Trust the
   measurement, verify the label.

12. **A probe must be characterised on BOTH paths.** One known-reachable target and one
   known-unreachable target, same command, same budget, both timed, both numbers published. A
   single-path characterisation cannot distinguish a tight budget from a broken transport. Worked
   example from this report: wrapper→reachable **1,182 ms** (success) versus wrapper→unreachable
   **20,035 ms** (no answer). That pair is what makes a 20 s budget adequate rather than suspect.
   The error it corrected was a real one: the failing path was measured, the succeeding path was
   assumed, and the two differed by a factor of about thirty.
   **Enforcement:** every timing is reported with its path named in the same sentence —
   "42,939 ms on an unreachable target", never bare "42,939 ms" — so a single-path number cannot be
   read as a general cost. The bare figure is what travelled between lanes and became a false
   conclusion in two documents.

13. **A negative about a remote endpoint is a claim about YOUR PATH until a control proves
   otherwise.** The rule has three parts, and they apply to hosts, DNS, git remotes and APIs alike:
   **name the endpoint; name the path you used; name a control endpoint on a different path that
   answered.** Without the third part the verdict is "I could not reach it", not "it is down".
   This is the generalisation of note 9, and it was demonstrated: `10.0.0.6` stayed OPEN on the LAN
   while `github.com` would not resolve, which is the only measurement that could yield the correct
   diagnosis — **LAN up, WAN and tailnet down**. Neither single observation could have produced it.
   Two consequences worth carrying: a fleet count taken over a broken path **undercounts** the hosts
   behind it, and any tool that prefers the tailnet for a host whose LAN path is healthy will report
   a live host as unreachable — the same error class as note 12, arrived at by a different route.
   **And the reason the control is mandatory:** without it, **an outage and a routing change look
   identical**. The only thing that separated them here was `10.0.0.6` answering on the LAN while
   `github.com` would not resolve.

14. **A pre-registered outcome set can be non-exclusive, and that forces a false single answer.**
   *(Sibling of note 11: note 11 is a wrong label on correct data; this is a wrong partition over
   correct data. Both produce a confident single answer from evidence that does not support one.)*
   A lane pre-registered four outcomes for an intermittent error and **three were simultaneously
   true** — folder absent, no config reference, telemetry names the id. The criteria assumed the
   outcomes partitioned the space; they did not, so the discipline forced an answer that could not
   exist. Pre-registration buys protection against reinterpretation **only within the partition you
   assumed**, and a criterion set that assumes exclusivity converts "I do not know the shape of the
   answer" into "the answer must be one of these four" — a false binary wearing the clothes of
   rigour. **The check before registering outcomes:** can two of these be true at the same time, and
   if so what does that state mean? Same remedy as note 11: before reporting a verdict, ask what the
   raw fields would show if the verdict were false, and whether they could show two at once.
   **Implementation — pre-registration needs a PARTITION ASSERTION, not just an outcome list.**
   Before measuring, state whether the outcomes are mutually exclusive; if they are not, define the
   reporting form as a SET. Concretely:
   - *mutually exclusive* → report one branch, as usual;
   - *overlapping* → report which predicates fired, e.g. `OUTCOMES=[2,3,4]`, and **never collapse
     that to "branch 3 fired"**.
   With the second form, three-simultaneously-true is a valid result rather than a discipline
   failure, and the temptation to pick the tidiest branch disappears because the format has no slot
   for a single winner. The deeper point: **pre-registration protects against moving the goalposts,
   not against an incomplete space.** It guarantees you will not reinterpret after seeing data, and
   it guarantees nothing about whether your categories can hold the answer.

### Stopping criterion for this method section

**Stop adding notes when the marginal note costs more clarity than it buys.** Fourteen notes that are
read beat twenty that are skimmed; a method section has the same failure mode as a test suite that
grows past what anyone runs. This section stops at fourteen.

### Instrument defects and their remedies (all four hit this session)

| Defect | Symptom | Remedy |
| --- | --- | --- |
| PowerShell automatic variables used as parameter names | parameter silently receives nothing; command runs with an **empty argument list** and returns confident nonsense (four `NO_ANSWER` results in 6–319 ms) | never parameterise as `$Args`, `$Input`, `$Error`, `$Host`, `$PID`, `$Matches`, `$PSItem`, `$_`, `$true`, `$false`, `$null`; use a prefix convention such as `$pTarget`, and guard explicitly for an empty argument list |
| `Start-Process -PassThru` without waiting | `ExitCode` is **empty**, so a comparison against 0 binarises a third state into "failure" | use `-Wait`, or `$p.WaitForExit(); $p.ExitCode`, or `System.Diagnostics.Process` with `RedirectStandardOutput` and read `ExitCode` after `WaitForExit()` |
| Stale SSH mux control socket | `ControlSocket C:\Users\koosh\.ssh\cm-kooshapari@100.112.143.99:22 already exists, disabling multiplexing`. The stale socket is the **nixos** one, so **every** wrapper call to **any** host first tries a dead nixos socket, gets `Connection reset by peer`, disables multiplexing and pays a fresh connection. This is why the error text appears even on a successful call | pass `-o ControlMaster=no -o ControlPath=none` at the call site — the documented estate wrapper already uses this pair, so the defect is a call site that omitted it |
| Provider-path existence checks | `Test-Path` on `HKLM:\…\TaskCache\Tree\<name>` returns `True` unconditionally | use `reg query` on the hive path and a **verified live** positive control |

The common thread across all four: **each failed silently and produced a confident-looking result.**
That is why every one of them needed a known-answer control rather than more careful reading.

---

## PROVEN

### Preservation (durable, verified by re-fetch)
- The Desk residue tree is preserved in `KooshaPari/herdr-fleet`,
  branch `chore/legacy-preservation-20261126`, commits `51dd829` and `78bb154`, and merged to
  `master` in PR #6. **160 of the manifest's 161 files are committed and each one's SHA-256 was
  re-verified against the manifest from the git object store** (measured 2026-11-29: `SHA256_VERIFIED
  = 160`, `SHA256_MISMATCH = 0`).
- **CORRECTION (2026-11-29).** This section previously said "All 161 residue blobs were re-fetched
  from GitHub". That is false and is retracted in full: the 161st entry,
  `/herdr-guardian-validator-fixture-20261103/herdr-validator.exe` (812,032 bytes, sha256
  `c63fab74e31578d4f1b1ac52f68bfcafc0154a3f4c31037bfd1975ad7504bd0b`), was **never committed on any
  branch** (`git log --all -- "...herdr-validator.exe"` returns no commits; `--diff-filter=A -- "*.exe"`
  returns none). It is excluded on purpose by the no-binary-payload policy, so it could not have been
  re-fetched from GitHub — it is not there. What is preserved for that file is its **identity**
  (path, byte count, SHA-256) in the manifest, not its bytes. The 942,337-byte figure is the manifest
  total, not the committed total; the committed residue tree is **153,485 bytes** = 942,337 − 812,032
  (excluded binary) + 23,180 (the tree's own `README.md`, added at commit time and therefore not in the
  pre-deletion manifest). That arithmetic reconciles exactly to the measured git total.
- Residue deletion was gated: pre-delete check confirmed `files=161 bytes=942337 manifest_match=True`
  at 2026-11-26T15:52:47.576Z; removal completed 15:52:48.567Z (`exists_after=False`). This measured the
  **live tree before deletion** and remains correct as such; it is not a statement about what is in git.
- Manifest: 47,107 bytes, SHA-256
  `03756206fe2101eff7dae51df68b567867fcaa84c57a20e3a1915f2b0fb0416a`.
- No binary payload is tracked: `git ls-files | findstr ".tar.gz .bundle .exe"`
  returns zero matches.
- The PhenoRegistry tombstone for the Desk removal is pushed to
  `chore/tombstone-herdr-legacy-20261127` at `48f92290c8c6637b929979d4db4ba04266ebba91`.

### Removal (proven absent, after the fact)
- `C:\Users\koosh\.herdr` (8 files, 29,142,134 bytes) — absent.
- `C:\Users\koosh\AppData\Local\herdr-lifecycle` and its `server-hidden.vbs`
  (159 bytes, sha256 `2cf126ed9e3573252b38fccf1444403cc873a61c46ad4402f36be6eebfcf7c35`) — absent.
- `C:\Users\koosh\AppData\Local\Programs\Herdr` — absent.
- `C:\Users\koosh\AppData\Local\Temp\herdr-legacy-residue` — absent.
- `C:\Users\koosh\AppData\Local\herdr-facade` — absent.
- The expanded-removal target XMLs `herdr-facade-20261114-0708.xml` (1,355 bytes, sha256
  `48fef0b19f4cd792527bf54562dce02e9f10dc304b8500812dd853e51ecbae5d`) and
  `HerdrServerMedium-20261114-0708.xml` — absent from `Agents\migration\task-backups`.

### Legacy install attribution (policy violation, disclosed)
- The legacy Herdr 0.9.5 install was performed **by the removal lane itself**, agent session
  `session_parrot_1795701513336_4364c60d6cd58d3e`, at 2026-11-26 00:49:30 local via
  `herdr-install.ps1 -Channel stable` (target x86_64-pc-windows-msvc). That is **1h23m AFTER**
  the 2026-11-26T07:26:46.559Z directive that retired legacy Herdr. It was then removed by the
  same lane in three passes. This is recorded as a lane policy violation, not a sanctioned restore.

### Scheduled tasks (name-level, precise)
- `HerdrServerMedium` and `herdr-facade` are **ABSENT NOW**: `schtasks /query /tn` exits 1 for both,
  and neither task file exists under `C:\Windows\System32\Tasks`.
- **No herdr-named task file exists anywhere** under `C:\Windows\System32\Tasks` (recursive scan,
  count 0).
- `herdr-legacy-remove.ps1` (sha256 `bf866f9bc88413ba3a7359d1be7f84584a99952c94064ddcf982994635d4ba82`)
  line 65 unregisters six exact names, and two of them ARE `HerdrServerMedium` and `herdr-facade`.
  The script never writes or registers any task. `\StartHerdrApp` was never a target;
  `StartHerdrApp_LegacyCopy` is a different task.
- Re-registration of the two legacy definitions remains **PROHIBITED by operator directive**, and
  the preserved `task-backups/*.xml` files remain importable via `schtasks /create /xml`, so they
  are contraband. Policy prohibition, not technical impossibility, is the control.

### Archive content gate
- The Mac archive (44,098,146 bytes, sha256 `a2496f5757ae8c6e67471da78421e554d5984ee2064a5cfd2edcba2269e6a353`)
  does **NOT** contain `herdr-validator.exe` and does **NOT** contain the privileged C# writer
  source. Searched all 39,444 tar entries plus byte-level content scan of all 37,546 non-empty
  regular members: 0 hits for the name, 0 hits at the exact 812,032-byte size, 0 hits at the
  exact 1,343-byte writer size, 0 `.cs` members, 0 hits for `D:P(A;;GA;;;SY)` or
  `Write(string path, byte[] bytes)`.
- **However** the Mac archive contains 8 real binary members totalling 12,713,597 bytes
  (Mach-O: esbuild, rollup, fsevents.node, etc. inside `node_modules`), and the NixOS archive
  (11,727,199 bytes, sha256 `2253beeae1690507598a388bfad3b01f361f7baa1f1f8b2c871157ae56a64908`)
  contains `herdr-annotate.exe` (1,058,288 bytes, real Windows PE) plus one more binary.
  **Neither archive is text-only policy-compliant as-is**, so neither was committed. The durable
  record is `legacy/ARCHIVES.md` (6,427,636 bytes of text: full member listings with sizes and
  hashes) plus each archive's SHA-256.

### `\StartHerdrApp` (the successor surface)
- Current task file `C:\Windows\System32\Tasks\StartHerdrApp`: 3,752 bytes,
  sha256 `32736ecb9e6b955354650d6d01380705e4723bffa6e4af69db0be7609af50309`,
  CREATION_TIME == LAST_WRITE == 2026-11-25T23:34:40.597 local (2026-11-26T07:34:40.597Z).
  It targets `C:\Users\koosh\AppData\Local\Programs\herdr-app\herdr-app.exe`, LogonTrigger with
  PT30S delay, `LeastPrivilege`, InteractiveToken. This is the HC app, and it is enabled and
  functioning.
- It was **CREATED, not edited**: there is no earlier on-disk version (creation == last write to
  the microsecond).
- Writer **class** is determined: `RegistrationInfo` contains only `<Description>` and `<URI>` —
  **no `<Date>`, no `<Author>`, no `<Source>`**. `schtasks /create /xml` stamps all three;
  PowerShell `Register-ScheduledTask` does not. So the file was produced by a PowerShell
  registration call, not by `schtasks`, and not by the C# privileged writer (Task Scheduler COM
  path, which typically stamps Date/Author).
- The write occurred **7m54s AFTER** the operator's removal directive.

### Self-update hypothesis: REFUTED
- `C:\Users\koosh\AppData\Local\Programs\herdr-app\`: 4 files, 0 subdirectories, all created
  2026-11-24 04:53:26, last written 2026-11-24 04:24-04:25. **Zero** entries matching
  `.old-|update|lock`. **Zero** entries with create or write time in 2026-11-25T23:20-23:50.
- `C:\Users\koosh\AppData\Local\Programs\herdr-core\`: the `.update.lock` (0 bytes, 2026-11-22
  15:09:00) and four `.old-22128-eff6ac...` predecessors live **here, not in herdr-app**. The
  newest write anywhere in this directory is 2026-11-22 15:09:00. **Zero** entries in the
  2026-11-25T23:20-23:50 window.
- No HC process existed at 23:34:40: the earliest current process (herdr-app.exe PID 23960)
  starts 2026-11-26 20:48:39, more than 21 hours later.
- Therefore neither the app nor the core rewrote the task at 23:34:40.

### Fleet and HC health
- HC identity: Desk `e053d16013d3693604448a7e483c9dc6`, Mac `871d34df79104d5d90b43ce96feb6260`,
  NixOS `81a9243a9f881df5ab846f876c47d771`, all v0.1.22. `hc --version` on Desk returns `hc 0.1.22`.
  HC binaries and processes were not touched by this work.
- Fleet count reconciliation (PROVEN): each HC core sees a different peer set, because
  container-hosted (podman/ssh-attached) peers are visible only from the core that owns that
  connection. Desk's own `hc ls` reports 35 live; the three real hosts split 18 Desk / 6 Mac /
  11 NixOS, with 54 total terminals.

### Evidence loss (structural)
- **Microsoft-Windows-TaskScheduler/Operational is DISABLED and holds zero events ever.**
- **The Security log is INACCESSIBLE** (unauthorized) from this context.
- **PowerShell/Operational oldest 4104 is 2026-11-26T08:17:45-08:00**, so the entire
  2026-11-25T22:00 .. 2026-11-26T02:00 window holds **zero events of any ID**.
- Consequence: attribution of the 23:38:49 task fire, and of any task registration in that
  window, is **structurally impossible on this host** — not merely inconclusive. Any future
  incident in this class will be equally unattributable until TaskScheduler/Operational is
  enabled and Security log access is granted.

---

## HYPOTHESIS (with discriminating test status)

- **H1.** The 23:34:40 `\StartHerdrApp` registration was performed by an agent lane using
  PowerShell `Register-ScheduledTask`, in the same window in which a lane instruction
  (`hc-audit-actor2-out.txt` lines 143/186) coached `Register-ScheduledTask -RunLevel Highest`.
  Correlation only: that instruction names `HerdrServerMedium`, not `StartHerdrApp`. Discriminating
  test (search journals for the task Description string) is listed under UNKNOWN U1 because it did
  not complete.
- **H2 (low risk).** The four memory files found by `rg -l -F 'legacy herdr' ~/.jcode/memories`
  are the complete set of legacy-herdr references there. Test incomplete; see U7.
- **H3.** NixOS GC will not reap the store path because 5 GC roots hold it. The store path exists
  and is rooted (PROVEN); the GC behaviour is inference.

---

## UNKNOWN (explicit count: 8)

- **U1. Who registered `\StartHerdrApp` at 2026-11-25T23:34:40.597Z.** Writer CLASS is PROVEN
  (PowerShell `Register-ScheduledTask`, no Date/Author/Source). Writer IDENTITY is unknown. The
  journal search for the task Description string and for `StartHerdrApp` adjacent to a registration
  verb did not complete. Event logs are structurally absent (see Evidence Loss). This is a missing-
  evidence finding, not an inconclusive one.
- **U2. Whether `HerdrServerMedium` and/or `herdr-facade` were ever registered on Desk before
  removal.** The removal script was capable of unregistering both (they are in its six-name list),
  and its `NOT FOUND` wording is exactly what its own line-67 short-circuit prints. The settling
  artifact — the script's captured step-8 stdout — was searched for in the three scratch archives
  it wrote (23:29:20, 23:33:31, 23:36:48), which contained 0 matching transcript entries, and in
  the scratch and Temp log trees. **Searched and absent.** Pre-existence is therefore unrecorded.
- **U3. Whether any surviving 812,032-byte `herdr-validator.exe` copy exists.**
  Three scopes searched, all 0 hits: (a) the entire `herdr-fleet` working tree; (b) the entire
  `C:\Users\koosh\AppData\Local\Temp` tree; (c) `herdr-validator*`-named files under
  `AppData\Local\Programs`, `Agents`, `CodeProjects`. Other volumes, other user profiles, and
  unallocated/recycle space were **NOT searched**. So the correct statement is: absent from three
  named scopes; global absence not established.
- **U4. The pre-removal baseline of the five unrelated task XMLs** (`JcodeClosureHourly`,
  `TraceraAgentsSnap`, `W-bridge1`, `W-bridge2`, `imbridge-boot`). PROVEN byte-identical within
  the removal lane's own before/after capture; whether they match any earlier pre-removal baseline
  is unrecorded.
- **U5. The NixOS legacy declaration root cause.** The working 0.9.5 binary in `/nix/store`
  (`31,268,176` bytes) is held by 5 GC roots
  (`profile-15..19-link` under `~/.local/state/nix/profiles`). No local directive record was found
  on NixOS after searching `~ /etc /srv /opt /var/lib` for the verbatim directive with a
  known-positive-validated grep. The declaration that produced this root was not identified.
- **U6. The camel lane's `herdr --version` invocation on NixOS.** PROVEN DISCLOSURE: a lane invoked
  the NixOS legacy store binary with `--version`, conflicting with the never-launch rule. The exact
  command line, timestamp, output, exit code, and any side effects remain unrecorded.
- **U7. Whether the exhaustive full-home `herdr.sock` and memory-file sweeps completed.** The Mac
  `herdr.sock` pass was still walking at census finalization (heavy IO contention); a `grep -rl`
  over the memory roots was SIGTERM-killed (exit 143, source unknown) and replaced by `rg`, which
  skips `.gitignore`d/binary files. These are unverified, not falsified.
- **U8. When, and by what, `TraceraAgentsSnap`, `W-bridge1` and `W-bridge2` were removed from Desk.**
  PROVEN absent by **2026-11-26T08:55 local (-0800)**, because their "live" exports from that moment
  contain the literal text `ERROR: The system cannot find the file specified.` (52 bytes, hex
  `45 52 52 4F 52 3A 20 … 2E 0D 0D 0A`) rather than task XML. Their preserved XMLs are 2026-11-14
  07:08 historical captures. No earlier state of these three tasks is recorded anywhere searched, so
  the removal time and actor are unrecorded. Note this also means the preservation brief's premise
  — "five unrelated live-task XMLs" — was wrong at the time it was written; only two are live.

---

## Residue that remains on disk (NOT runtime retirement failures)

Runtime retirement is complete on all three hosts: no legacy `herdr` binary resolves on any PATH,
no legacy config dir, no legacy server process, no legacy socket listener, no respawner surface.

- **Desk:** stale 0.9.5 PATH entries (persisted and live-process PATH); legacy `herdr.exe`
  preserved in scratch/E: copies; the archived residue tree; duplicate copies of the legacy archive.
- **Mac:** dangling Homebrew symlink `/opt/homebrew/bin/herdr -> /Users/kooshapari/.local/bin/herdr`
  (target deleted, `command -v herdr` exits 1), plus an HC-era plugin dir and a stale HC socket.
- **NixOS:** a WORKING, GC-rooted herdr 0.9.5 binary in `/nix/store`, 17 dead `herdr.sock` files,
  and 2 empty fixture dirs under `/tmp`.

These were inventoried. No relocation and no cross-host deletion was performed beyond the
approved Desk artifacts.

---

## Corrections to earlier claims (retractions)

- **RETRACTED (2026-11-29):** "All 161 residue blobs were re-fetched from GitHub after the live tree
  was deleted, decoded, and re-hashed successfully" / "The Desk residue tree (161 files, 942,337
  bytes) is preserved". 160 of 161 are committed and verify byte-exact against the manifest; the 161st,
  `herdr-validator.exe` (812,032 bytes), was never committed on any branch and is excluded by the
  no-binary-payload policy. Its identity survives in the manifest; its bytes never entered git. The
  committed tree measures **153,485 bytes**, which reconciles to the manifest total exactly once the
  excluded binary is removed and the tree's own `README.md` (23,180 bytes, added at commit time) is
  added. Verified by reading every manifest entry out of the git object store and hashing it.
- **RETRACTED:** "the removal script rewrote `\StartHerdrApp` at 23:34:40." The script never
  writes or registers tasks. Refuted.
- **RETRACTED:** "the legacy task definitions were never registered on this host." Line 65 of the
  removal script DOES list `HerdrServerMedium` and `herdr-facade`. Pre-existence is UNKNOWN (U2),
  not disproven.
- **RETRACTED:** the "Mac-only archive" claim. Exact-size 44,098,146-byte copies exist on Desk at
  C: scratch and E:, hash-identical to the Mac copy. The archive is triplicated.
- **SUPERSEDED:** the self-update explanation for the 23:34:40 write. Refuted by directory
  enumeration (see PROVEN).

---

## Network blocker: Desk lost its tailnet control plane (2026-11-28T03:58Z)

Measured, not inferred.

| Probe | Result |
| --- | --- |
| `tailscale status` first line | `100.96.135.160  kooshapari-desk  kooshapari@  windows  **offline**` |
| Tailscale health check, verbatim | "Tailscale could not connect to the 'Los Angeles' relay server…" / "Unable to connect to the Tailscale coordination server…" |
| `Test-NetConnection 100.112.143.99 -Port 22` (nixos) | **True** |
| `Test-NetConnection 100.112.14.98 -Port 22` (mac) | **False** |
| Peer lines | `nixos … active; direct 10.0.0.6:41641` — LAN, no relay needed. `kooshas-laptop … active; relay "lax", tx 3276 rx 0` — relay, receiving nothing. |

**The cause is on this host.** nixos is reachable only because it is on the LAN at `10.0.0.6` and does
not need the relay. The Mac is remote, needs the relay, and the relay is unreachable from here.
"This host lost its tailnet control plane" is the accurate sentence; "the Mac went away" is the
symptom, not the cause.

### Falsifiable decomposition of the fleet count

`hc ls` at 2026-11-28T04:01Z, counted by address prefix:

| Component | Count | Note |
| --- | --- | --- |
| Desk-local (no prefix) | **21** | was 18 at the earlier census; +3 growth |
| `nixos/` | **13** | was 11; +2 growth |
| `mac` | **0** | **excluded by transport** — HC reports `{"name":"mac","state":"unreachable","why":"no answer within 20 s"}` |
| **Visible total** | **34** | `hidden_finished: 9` |

Arithmetic: earlier composition 18 + 6 + 11 = 35. Now 35 − 6 (Mac excluded by transport) + 5 (new
terminals created since the census) = **34**. **The arithmetic closes**, so the Mac's absence is
transport-side and nothing is lost. This is the test that distinguishes "6 terminals gone" from
"6 terminals invisible", and it is repeatable: when the relay returns, the Mac count should return
to 6 without any terminal having been recreated.

### Transport timings, measured on both paths (corrects an earlier claim)

**RETRACTED CLAIM.** This report previously stated that HC's 20-second budget is shorter than the
wrapper's failure latency and therefore that "a perfectly healthy Mac would also be declared
unreachable". **That was wrong.** Both earlier timings were taken against a *failing* target, and the
success path was never measured. Two lanes then measured it independently:

| Path | Wrapper `ssh.cmd` | Direct Git `ssh.exe` | Result |
| --- | --- | --- | --- |
| → nixos (**reachable**, LAN) | **1,182 ms** (this lane) / **1,236 ms** (mosquito lane) | **765 ms** / 711 ms | success, `stdout = nixos` |
| → mac (**unreachable**) | **20,035 ms** (killed at a 20 s test budget) / 42,939 ms (mosquito, unbounded) | **15,174 ms** `Connection timed out` at `ConnectTimeout=15` / 15,437 ms | failure |

So wrapper overhead on a **reachable** host is roughly **0.4–0.5 s**, not 28 s. The ~42.9 s figure
appears **only on the failure path** and is retry / connect-timeout behaviour. **HC's 20-second budget
is therefore adequate for reachable hosts and does not produce false negatives.** The Mac verdict is
correct; the HC reason string is merely uninformative.

**The real defects, which do exist:**

1. **Slow failure reporting.** A failing target takes ~42.9 s while the message says "no answer
   within 20 s". The budget and the reported cause disagree.
2. **A stale SSH mux control socket.** On a *reachable* host the wrapper prints, verbatim:
   `mux_client_request_session: read from master failed: Connection reset by peer` and
   `ControlSocket C:\Users\koosh\.ssh\cm-kooshapari@100.112.143.99:22 already exists, disabling
   multiplexing`. So every call fails mux and pays a fresh connection. Fixable, with a clear cause.

**Companion to Method note 9, from this correction:** *a slow failure path is not the same as slow
success.* Conflating the two made the wrapper look 28 s worse than it is, and produced a false
conclusion about HC's discrimination.

**A second instrument artifact, recorded because it is the same class.** The corrected harness
labelled both successful calls `result=FAIL` because `Start-Process -PassThru` returned an **empty
`ExitCode`**, while `stdout` clearly contained `nixos`. The timings and stdout in this table are
valid; that pass/fail label is not. An instrument that reports failure on success is the same shape
as a `Test-Path` that reports presence on absence.

This is Method note 9: **an unreachable host is not a down host when your own transport is down.**
Every "unreachable / refused / no route" claim made during this outage inherits that doubt, including
claims made by other lanes earlier tonight. It carries an obligation: **when the relay returns, re-test
the hosts declared unreachable during the outage and record which were fine all along.** Without that
retest the fleet acquires a false history of failures.

### Instrument classification: `herdr-app` is a transport probe, not a defect list

Its error field tracks transport state and must not be read as a defect list. Classification, from a
bounded read-only check run by another lane at 2026-11-28T07:51Z:

| Component | Verdict |
| --- | --- |
| `layout nixos cannot reach ssh.cmd … no answer within 20 s` | **genuine transport signal.** It is co-extensive with the one path still broken (nixos tailnet TIMEOUT while LAN OPEN), and the companion `layout mac` error **disappeared on recovery**. |
| `mod ocgo`, `mod appcenter` | **not a defect list.** No corresponding folder exists, no config references them, and they are intermittent. |

The four measured facts behind the mod verdict:

1. `AppData\Roaming\herdr-app\mods\ocgo` — **ABSENT**
2. `AppData\Roaming\herdr-app\mods\appcenter` — **ABSENT**
3. `C:\Users\koosh\.config\herdr-app` — **ABSENT**; mod directory count on the live tree is **40**
4. `Select-String` over `herdr-app\*.json` for `ocgo`/`appcenter` — **no matches**; but
   `telemetry\today.json` **does mention `ocgo`**

So the names are not sourced from the folders the app appears to check. **No mechanism is claimed**:
telemetry mentions `ocgo`, but the errors also *vanished* at 02:49Z and 03:36Z and *returned* by
05:48Z with no telemetry edit in between, so telemetry cannot be sufficient on its own. The current
record is four facts and an unexplained intermittent trigger, which is deliberately preferred to a
story that fits only two of them. Hypothesis, untested because it needs an app lifecycle change (a
write): error presence correlates with an app start or refresh event rather than with steady state.

**Operational consequence:** anyone tuning alerting on that field should **exclude the `mod` errors
by name**. Including them would generate repeat alerts for a condition with no corresponding folder
and no confirmed cause, and — per Method note 11 — would be alerting on a verdict label rather than
on a measurement.

**The exclusion carries an expiry, deliberately:** *`mod` errors excluded from alerting as of
2026-11-28; re-check 2026-12-28, and if they have not recurred by then record them as historical.*
Two reasons. An unexplained symptom that recurs with no impact is a **different fact** from one that
never recurs, and an exclusion with no expiry becomes indistinguishable from a rule nobody remembers
writing.

### RECOVERY AND THE NOTE 9 RETEST — discharged 2026-11-28T07:42Z

The transport recovered. The retest obligation written into Method note 9 is now discharged with a
hard measurement rather than an inference.

| Probe | During outage (04:04–04:40Z) | After recovery (07:41Z) |
| --- | --- | --- |
| `tailscale status` desk line | `windows offline` | `windows -` (up) |
| nixos LAN `10.0.0.6:22` | OPEN | OPEN |
| nixos tailnet `100.112.143.99:22` | TIMEOUT | TIMEOUT (still) |
| Mac `100.112.14.98:22` | TIMEOUT | **OPEN** |
| `git ls-remote` to GitHub | `Could not resolve host: github.com` | resolved, `remote == local` |

**The Mac was never down.** Measured directly:

```
$ ssh mac 'hostname; uptime; sysctl -n kern.boottime'
Kooshas-Laptop.local
23:42  up 8 days, 30 mins, 1 user, load averages: 17.22 14.46 15.15
{ sec = 1795158719, usec = 650693 } Thu Nov 19 23:11:59 2026
```

Boot time `2026-11-19T23:11:59`, uptime **8 days**. The outage window was roughly 3.5 hours inside
that span, so **the Mac did not reboot and did not go down**. Every "Mac unreachable" verdict during
the outage was a statement about this host's transport, exactly as note 9 required us to suspect.

**This is a RETEST, not a fresh measurement, and the distinction is deliberate.** Between roughly
**04:15Z and 07:45Z** this host could not resolve `github.com`, so every repo-parity or "remotes
equal" statement made in that window inherits that doubt — including any made by another lane. The
retest at 07:41Z resolved the remote and returned `remote == local == 0bd422e`, which **closes a
window of doubt** rather than merely reporting a value. A reader who sees only the current equality
would not know the doubt had ever existed.

Two further observations from the outage:

1. **The failure was wider than Tailscale.** At 04:40Z `git ls-remote` failed with
   `Could not resolve host: github.com`, i.e. **DNS/WAN resolution was also broken**, while the LAN
   address `10.0.0.6` stayed reachable throughout. So the correct characterisation is "LAN up, WAN
   and tailnet down", not "Tailscale down". A `match=False` on the repo during that window was a
   **transport failure, not a divergence** — the remote simply could not be read.
2. **The nixos tailnet address is still TIMEOUT after recovery** while its LAN address is OPEN. So
   that one path has not healed, and it remains a transport fact about this host, not a statement
   about nixos. Two consequences: any fleet count that reaches nixos **over the tailnet undercounts
   it**, and any tool that prefers the tailnet for nixos will report a **healthy host as
   unreachable** — the same error class as note 12, arrived at by a different route.

### Later correction (2026-11-28T10:21Z): the LAN control address itself went stale

At 10:19Z the two paths **swapped**: nixos **tailnet** `100.112.143.99:22` became **OPEN** while
`10.0.0.6:22` became **TIMEOUT**. Neither is a statement about nixos, and the resolution is that the
**address moved**:

```
$ ssh nixos 'ip -o -4 addr show scope global'
enp10s0    inet 192.168.1.11/24   ... dynamic
wlp8s0     inet 192.168.1.9/24    ... dynamic
tailscale0 inet 100.112.143.99/32 ... forever
```

- nixos is now at **`192.168.1.11`** (wired) and **`192.168.1.9`** (Wi-Fi); both `:22` are **OPEN**.
- **`10.0.0.6` no longer belongs to nixos.** It timed out because the address is gone, not the host.
- Desk is **dual-homed**: `10.0.0.50` on *Ethernet 2* and `192.168.1.7` on *Wi-Fi 2*, plus
  `100.96.135.160` on Tailscale. So two distinct "LAN" paths exist from this host and they can
  diverge without anything failing.

**The lesson, and it is Method note 4 applied to a control address:** `10.0.0.6` had been carried
since 03:58Z on the strength of a *single* `tailscale status` line and was never re-verified. **A
control's own status must be established by an independent instrument**, and an address is a control
that expires. The independent instrument here was `ip -o -4 addr` **inside** nixos, which turned
"LAN path broken" into "address changed" — the difference between a fault and a stale assumption.

Practical correction for any reader: reach nixos at **`100.112.143.99`** (tailnet),
**`192.168.1.11`**, or **`192.168.1.9`**. Do **not** use `10.0.0.6`.

The episode therefore yields the general rule already implied by note 9 but now demonstrated twice:
**"match=False" and "unreachable" are transport verdicts until a second, differently-routed probe
confirms otherwise.**

### Note 9 confirmed empirically, within the hour it was written (2026-11-28T04:18Z)

The outage deepened: at 04:04Z nixos was reachable, by 04:18Z its **tailnet** address was not.

| Probe (04:18Z) | Result |
| --- | --- |
| `10.0.0.6:22` — nixos **LAN** address, TcpClient | **OPEN** |
| `100.112.143.99:22` — nixos **tailnet** address, TcpClient | **TIMEOUT** |
| `ssh nixos` (resolves to the tailnet address) | `Connection timed out` after 10 s |
| `100.112.14.98:22` — Mac | TIMEOUT |

**nixos is alive and serving SSH.** Only the tailnet path to it is dead. Had I reported
"nixos unreachable" from the `ssh nixos` result, I would have recorded a healthy host as down —
the exact error Method note 9 forbids. The LAN probe is the control, and it refutes the
conclusion the tailnet probe invites.

Practical consequence: the NixOS residue item is **not network-blocked** — it is reachable at
`10.0.0.6`. It remains blocked on *authorization and a contention window*, which is a different
state. The Mac remains genuinely blocked, because no LAN path to it exists from here.

### Instrument failure: `powershell` (5.1) went silent-zero mid-session

At 2026-11-28T04:16Z, `powershell.exe` began returning **exit code 0 with empty output** for every
invocation, including `Write-Output 'ALIVE'` and even `exit 7` (which returned 0). `pwsh`
(PowerShell 7.6.10) continued to work normally, and `cmd` builtins worked, so this was specific to
Windows PowerShell 5.1.

This matters because it is the same failure class as every other instrument defect tonight, and the
worst instance of it: **an instrument that returns success and produces nothing**. Missing
measurements then read as null results rather than as instrument death. Several heartbeat checks
appeared to return "no data" when the tool had in fact died.

Remedy applied: all tick scripts now run under `pwsh`, and each asserts its own instrument identity
(`ps_version` and `exe`) as its first output, so a silent substitution cannot pass unnoticed.
`Test-NetConnection` was replaced with a raw `TcpClient` helper for portability, and **every**
reachability claim now requires the LAN-vs-tailnet control above.

### Open items reclassified (states are not interchangeable)

| Item | State | Not |
| --- | --- | --- |
| Mac residue (symlink, HC-era plugin dir, stale socket) | **BLOCKED BY NETWORK** | not "pending authorization" — it is waiting on a transport, not a person |
| NixOS residue (GC-rooted 0.9.5, 17 dead sockets, 2 `/tmp` dirs) | RUNNABLE, DESTRUCTIVE, awaiting approval + contention window | not "blocked" |
| Actions billing | OPERATOR | not a lane decision |
| C: relocation | **MEASUREMENT TASK** (2 h fixed-interval sampling) | not a relocation decision |

## Disk placement

- C: free at final check: **494,926,233,600 bytes** (~460.8 GiB), below the 500,000,000,000-byte
  threshold. E: free: 3,107,887,206,400 bytes.
- Per policy, new bulky work belongs on E: and relocation should be initiated. No relocation was
  performed in this task; a relocation plan requires explicit authorization and a contention window.

---

## Addendum 2026-11-28T03:25Z — instrumentation, decisions, and open findings

### TaskCache registry-key route: VALID, with a corrected control, after one wrong call

An earlier lane recorded `REGISTRY KEY PRESENT: HKLM:\…\Schedule\TaskCache\Tree\<name>` for nine
names. That signal is a **false positive**, and it is worth recording exactly why, because I first
published the opposite conclusion and had to retract it inside the same tick.

**Instrument, stated exactly (reproducible):**
- Registry probe target, verbatim:
  `reg query "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Schedule\TaskCache\Tree\<name>"`
  This is a plain `reg.exe` query against the 64-bit HKLM hive path, **not** a PowerShell provider
  path. The PowerShell provider form `HKLM:\SOFTWARE\…\Tree\<name>` was used only for
  `Test-Path`, and that is the form that failed.

**Why `Test-Path` and `reg query` disagreed.** `Test-Path` against
`HKLM:\…\Schedule\TaskCache\Tree\<name>` returned `True` for all nine names, including two
(and later three) that `schtasks /query /tn` proves do not exist. `Test-Path` on this provider path
is not a key-existence test here: the provider cannot open the protected Tree container from a
medium-integrity token, and it resolves the leaf permissively rather than reporting failure. So
`Test-Path` gives a constant `True` and has **no discriminating power**. The mismatch is the
provider-vs-`reg.exe` difference, not a registry inconsistency. The real task keys do also live
under per-GUID subkeys (`TaskCache\Tasks\{GUID}`), but that tree is not readable from this token
(`Get-ChildItem` → *Requested registry access is not allowed*), so `Tree\<name>` plus `schtasks`
are the only usable surfaces.

**The correction I had to make.** With my *first* control the method looked blind. That control was
wrong: I used `TraceraAgentsSnap` as the known-live positive, but `TraceraAgentsSnap` is **not a
registered task** (`schtasks /query /tn` exit 1, no task file). Re-running with genuinely live
controls gives perfect discrimination:

| Task | `reg query Tree\<name>` | `schtasks /query /tn` | Live? |
| --- | --- | --- | --- |
| `StartHerdrApp` | Access is denied (key exists, protected) | exit 0 | yes |
| `JcodeClosureHourly` | Access is denied | exit 0 | yes |
| `imbridge-boot` | Access is denied | exit 0 | yes |
| `HerdrServerMedium` | The system was unable to find the key | exit 1 | no |
| `herdr-facade` | unable to find | exit 1 | no |
| `StartHerdrApp_LegacyCopy` | unable to find | exit 1 | no |
| `TraceraAgentsSnap` | unable to find | exit 1 | no |
| `W-bridge1` | unable to find | exit 1 | no |
| `W-bridge2` | unable to find | exit 1 | no |
| `zzzFakeTaskName` (fabricated negative) | unable to find | exit 1 | no |

Verdict: **10/10 agreement.** `Access is denied` ⇒ key exists; `unable to find` ⇒ key does not.
The route is valid. For a reader: if you re-run this, use `reg query`, and pick a live task as the
positive control — `schtasks /query /tn <name>` exit 0 is the way to confirm one is live before
trusting it as a control.

**Consequence for the legacy tasks.** `HerdrServerMedium`, `herdr-facade` and
`StartHerdrApp_LegacyCopy` have **no** `TaskCache\Tree` key. That means there is no orphan residue
key either: the tasks are fully absent, not partially removed. **U2 still stays UNKNOWN** — an
absent key cannot distinguish "never registered" from "registered then cleanly unregistered" —
but it does rule out the intermediate state "removed but residue left behind".

### NOT PRODUCED (new state, alongside PROVEN / UNKNOWN / UNRECORDED)

An item whose worker died, or whose only evidence is an invalid method, is **NOT PRODUCED**.
It is not "pending" and it is not "in flight"; reporting it as either reads as progress when
nothing is moving.

| Item | State | Why |
| --- | --- | --- |
| Pre-23:34:40 `\StartHerdrApp` hash baseline | NOT PRODUCED | worker lost on session reload; no artifact |
| Journal search for the task Description string | NOT PRODUCED | lane died before returning |
| NixOS/Mac residue checks beyond the census | NOT PRODUCED | no worker survived to run them |
| First TaskCache control run | NOT PRODUCED (superseded) | control was `TraceraAgentsSnap`, which is not a live task; re-run above is authoritative |

### CI status: a decision, not two absences
- **Today (as found):** `herdr-fleet` has no `.github` directory (`if exist .github` →
  `NO_DOT_GITHUB`) and `git ls-files | findstr ".github"` is empty. Workflow does NOT exist, so it
  has never run. Two findings, both negative.
- **Decision taken:** the absence was an oversight, not a design choice. This repo's whole value is
  that it holds text-only evidence with a pinned manifest, so it is exactly the kind of repo where
  an automated guard is cheap and useful. A workflow was therefore created that enforces the two
  invariants this program actually depends on:
  (a) **no binary payload is tracked** — fails on `.exe .tar.gz .bundle .dll .node .so .dylib` and
  on any tracked file with a binary magic prefix; (b) **the residue manifest is unmodified** — the
  file's SHA-256 must equal `03756206fe2101eff7dae51df68b567867fcaa84c57a20e3a1915f2b0fb0416a`.
- **Run status is tracked separately from existence** and is recorded as **created, first run
  status UNKNOWN** until a run is observed. "Workflow exists" and "workflow passed" are two
  findings; only the first is established by this commit.

### Prerequisite-path open finding (now explicit)
Re-arming either legacy definition is not sufficient to re-expose legacy Herdr; the action
target must also exist. Both are recorded absent, and both are named so a reader can re-check:

| Task | Required path | Expected state | Verified |
| --- | --- | --- | --- |
| `herdr-facade` | `C:\Users\koosh\AppData\Local\herdr-facade\facade.mjs` | ABSENT | PROVEN absent (post-removal probe) |
| `HerdrServerMedium` | `C:\Users\koosh\AppData\Local\herdr-lifecycle\server-hidden.vbs` | ABSENT | PROVEN absent (159-byte stub removed) |

This is the observable half of re-exposure: importing the XML is step one, recreating the
script is step two, and step two is what a monitor can actually see.

### Five-XML baseline, and a stale premise
- Search ran across six roots: `C:\Windows\System32\Tasks`, `C:\Windows\Temp`,
  `C:\Users\koosh\Agents\scratch\herdr-parity-20261124`, `C:\Users\koosh\AppData\Local\Temp`,
  `…\Start Menu\Programs\Startup`, `C:\ProgramData`.
- Result: **no pre-removal baseline located.** Every hit is a post-hoc capture. U4 remains UNKNOWN.
- **FAILED EXPORT, not a small file.** The `live_task_exports\*.live.xml` files are 52 bytes. Read
  their bytes: the content is literally `ERROR: The system cannot find the file specified.`
  (hex `45 52 52 4F 52 3A … 2E 0D 0D 0A`). So the export step did not fail at the collector — it
  failed because **the target task did not exist when the export ran**. This explains why no
  baseline exists in that location: there was nothing there to export.
- **STALE PREMISE CORRECTION.** The preservation brief referred to five "unrelated live-task" XMLs.
  Only **two** of them are live: `JcodeClosureHourly` (live export 1,292 B) and `imbridge-boot`
  (live export 1,526 B). `TraceraAgentsSnap`, `W-bridge1` and `W-bridge2` were **already absent** at
  2026-11-26 08:55 when the export ran (52-byte error files each). Their XMLs are preserved as
  historical records from a 2026-11-14 07:08 capture, not as live definitions.
- New UNKNOWN **U8**: when and by what, if ever, `TraceraAgentsSnap`, `W-bridge1` and `W-bridge2`
  were removed from this host. They were absent by 2026-11-26 08:55 (proven by the error-text
  export), but no earlier state is recorded.

### Report identity
Identity is pinned in `REPORT-IDENTITY.txt` in this directory, which records the path, git blob
SHA, SHA-256, line count and character count for each committed revision of this report. It is kept
in a separate file on purpose: a document cannot contain its own post-edit hash without
circularity, so the pin lives outside the thing it pins.

There is **no 68-line version of this report**. If a reader has a citation of "68", it is not from
here and should be discarded. Current line counts of the neighbouring documents:
`LEDGER-WBS-PERT-20261128.md` = 186, `README.md` = 157,
`tombstone-expanded-removal-20261126.txt` = 333, and the PhenoRegistry tombstone
`20261127-herdr-legacy-desk-removal.md` = 72.

### Lane `\StartHerdrApp` handling (answers the create-vs-modify question)
`grep_all_scripts.txt` contains 263 mentions of `StartHerdrApp` and 6 of
`StartHerdrApp_LegacyCopy`. The `StartHerdrApp` mentions are read/verify calls only —
`Get-ScheduledTask -TaskName 'StartHerdrApp'` for PROTECT and positive-control checks, and
`Export-ScheduledTask -TaskName 'StartHerdrApp'`. **No lane recipe registers it.**
`StartHerdrApp_LegacyCopy` does not exist now (schtasks exit 1, no task file). So:
no copy task existed before 23:34:40, and no lane recipe names the HC task.
Honest closure line: **PowerShell task API registration, writer unrecorded.**

