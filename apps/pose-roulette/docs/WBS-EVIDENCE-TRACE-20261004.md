# Current checkpoint addendum — 2026-10-07

This addendum supersedes the older version/count claims below; the original WBS mapping remains historical until a fresh requirement audit. It records evidence levels separately from acceptance.

| Surface | Current source and evidence | Boundary |
|---|---|---|
| Android | 0.5.8+10, source `15c26635745bcd4cc0607c7ff5ec5c4d4253164a`; Codemagic run `6ac2b9e57394575b200b1547` finished in 6m04s. 57 hosted Flutter tests, 50 source checks, 5 packaging tests reported in draft PR #175. Development-signed arm64 debug APK and delivery ZIP linked there. | Build and hosted regression evidence only; no target-phone installation or acceptance. Recheck artifact hash against the build manifest before delivery. |
| Web | 0.7.1-rc.12, source `616ba3758c0a09e8ea92b49e4f6ef1ad3c090203`; 28 core synthetic raster cases, 11 reliability test files, 26 identity checks, 38 asset hashes recorded. The existing production URL's live `app-version` meta tag read `0.7.1-rc.12` on 2026-10-07. | Live identity observed; exact deployed source/content hash has not been independently proven here. No new actual-model corpus or target-phone result. |
| iOS | Earlier 0.5.8+8 unsigned Xcode compile succeeded. | No signed/installable IPA; signing paused by owner. |
| Cost | Last recorded Codemagic observation in PR #175: 92/500 included minutes used, subscription disabled and no transactions. | Permanent zero spend; live billing state should be checked before any further hosted run. |

The older 0.5.8+8 and rc.9 rows below are dated snapshots, not the current release. W03.6 hosted execution advanced through +10. W04.5–W04.8 and W05.7–W05.10 still need actual-model L3 and physical-device L4 qualification; L5 repeated user acceptance remains open. The next gate is to reconcile the latest APK manifest and live web source, then run difficult-reference inference and a complete physical-phone journey. No current completion percentage is assigned.

---

# Pose Roulette — WBS progress and evidence trace

Snapshot: 2026-10-04. This table records implemented scope and remaining acceptance separately. No new weighted coverage calculation was performed. The older 50.5% full coverage, 52.9% core coverage and 48.3% readiness indices remain historical audit values, not current percentages.

## Evidence levels

| Level | Meaning |
|---|---|
| L0 | Static/source assertions and release/preflight checks |
| L1 | Numerical/unit logic, including actual hosted Flutter tests |
| L2 | Mocked browser/component integration; synthetic live browser journeys are explicitly bounded |
| L3 | Actual model inference on the defined reference corpus |
| L4 | Actual target-device behavior |
| L5 | Repeated user acceptance |

A hosted compiler output is artifact evidence, not L3/L4 perception acceptance. Core G3 still requires L3 plus selected L4 evidence.

## Work and acceptance trace

| WBS / requirement / acceptance trace | Progress supported by current evidence | Evidence achieved | Remaining exit gate / blocker |
|---|---|---|---|
| W03.6 → R54, R57 → T31, T32 | Web processing retry/cancellation/supersession and bounded cache/decode recovery; failed corrected-mask writes now preserve the usable edit while warning it is session-only. Native unique manual/quality mask paths now persist and reload with bounded path validation; the 0.5.8+9 candidate adds synchronous candidate rollback before terminal metadata snapshots | L0/L1 native lifecycle, lane and storage checks; L2 web manual-cache-failure regression | The v0.5.8+9 terminal-save fix is awaiting hosted Flutter execution; timeout does not cancel underlying ML/IO. Device ETA calibration absent; no numerical ETA acceptance |
| W04.5 → R56 → T33 | Reference preprocessing paths and earlier synthetic preparation tests exist | L0/L1 source/synthetic evidence only | Controlled difficult-reference bake-off: original/crop/2×/contrast/denoise/sharpen/rotations with measured mask quality and timings. New L3 benchmark pending |
| W04.6 → R59 → T35 | Difficult-case benchmark work remains open | No new L3 corpus evidence | Supplied hard images plus clean controls, controlled transformation comparisons and branch-selection evidence |
| W04.7 → R60 → T35, T36 | Mask/shape support exists; no current acceptance of the full requested human-shape scorer | L0 source and earlier synthetic logic do not establish quality scoring completeness | Qualify torso/joint support, connected components/islands, area/coverage/scenic foreground and contour agreement; accept useful masks without mandatory landmarks |
| W04.8 → R64 → T39, T40 | Native mask and joints publish independently; qualified mask can remain useful while BODY evidence recovers | Hosted L1 lane/tracking regression evidence; Android compile | Actual live-mask inference and good-mask/bad-landmark hard-case regression require L3/L4 |
| W05.7 → R64 → T39, T40 | Web numerical registration has 22 synthetic cases, including nonfinite torso confidence and mirrored partial visibility; native aspect-preserving reference projection checked | L1 numerical registration/projection; L2 bounded synthetic browser journeys | Coarse alignment reliability across corpus, masks/contours/joints and orientation hypotheses; physical camera geometry not qualified |
| W05.8 → R20, R22, R64, R66 → T11, T13, T39, T40 | Native BODY recovery requires three new ordered positive frames after negative evidence; SHAPE likewise requires three fresh masks. Independent mask evidence remains usable | Hosted L1 tracking tests; APK compile | Loss/recovery persistence and flicker under actual camera/model noise require L3/L4; sustained negative and coaching-state UX need phone acceptance |
| W05.9 → R53, R65, R66 → T29, T30, T41, T42 | Candidate anatomical anchor checks reject nonfinite inputs, excessive displacement, torso inversion/area distortion, bone distortion, energy and limb-direction changes over 30°; new rule is pending hosted execution | L1 anchor safety; earlier web synthetic TPS evidence | Native active renderer remains rigid. Native interpolated TPS mesh is not qualified. Full mesh Jacobian/fold-over, local area, bending, residual and pose-family acceptance remain open |
| W05.10 → R21, R61, R62, R66 → T37, T43 | Observed/inferred/unknown semantic state; hidden wrists/knees remain uncertain; screen orientation does not assert physical support; torso-relative spans resist image rotation | L1 native semantic tests; L1 web fixture groups; source wiring L0 | Model-derived geometry and actual unusual/occluded poses require L3/L4. No SLM acceptance claimed |
| W01.6 → R30, R32, R33, R65 → T41, T42 | Native preflight checks affect failure status; latest hosted run has 48 passing L0 checks and 48 passing L1 Flutter tests | Actual hosted runner + Android compile, integrity evidence | Re-run on later source changes as appropriate. Passing preflight does not establish ML/device quality |
| Native APK → W01.4/.5, W12.1/.3 → R32 → T22, T23 | Version 0.5.8+8 arm64 debug APK compiled and retrieved; ZIP/APK CRC and four enclosed SHA-256 entries verified | Compiler/artifact evidence + L0/L1 | Phone installation, camera/cutout/save-original/grader/recap gate and matched-camera benchmark remain L4 pending. Debug signing is not store distribution |
| Web 0.7.1-rc.9 → W03/W05 reliability; W07/W09 recap/export → R26–R29, R45 → T18, T19 | Attempt-owned template retry fix retained. Corrected-mask cache failure now preserves the mask for this session and reports the reload risk. RC9 deployed to Vercel production and its live metadata reads rc.9 | L0 26 release identity checks; L1 22 registration cases; L2 11 scheduler regressions, full 10-file suite and prior live synthetic browser export smoke | New corrected-mask cache failure is mocked-storage L2 only; no new difficult-reference L3, target-phone L4 or repeated acceptance L5 |
| iOS → native R32 → T22, T23 | Version 0.5.8+8 unsigned iOS app compiled from source `44c5ba10715cc52b27531452050f26026c563fab`; Xcode reported build complete in 70.5s | Codemagic run `6ac2b1767394575b200b1351`; unsigned app ZIP SHA-256 `8a67a549b81b688fc8f9b5d8319839ab9b1e74c664d80dcad3c45f02142f85c9` | Signing paused by owner. The output is explicitly not installable; no signed IPA, TestFlight upload, device install or acceptance |

The R/T mapping preserves the prior audited trace. It has not been re-audited against a fresh requirements workbook. W04.6 and W04.7 share T35 as previously recorded; no acceptance identifiers were invented.

## Current artifacts and source evidence

Latest native evidence: [reliability-recovery-20261004-v058.json](../ci/evidence/reliability-recovery-20261004-v058.json). Earlier checkpoint: [reliability-recovery-20261004.json](../ci/evidence/reliability-recovery-20261004.json).

- Native version: 0.5.8+8.
- Source: 76d5e9f8f13b0e4a1b6c290ce71bdbef98731038.
- [Codemagic build](https://codemagic.io/app/6abea53218ce0d48448b19ba/build/6ac2ad6c7394575b200b1213): finished in 425 seconds.
- APK SHA-256: 984169e10d2746b96ecfdd1d8c88c9930a775fe347fa2265776504e5be1494e0.
- Supersedes 0.5.6 compile evidence for the current Android output.

Earlier native implementation boundaries: [parallel iteration](../ci/evidence/reliability-parallel-iteration-20261004.json) and [independent publication iteration](../ci/evidence/reliability-iteration-20261004.json).

Web evidence is in the separate web checkout:
- evidence-reliability/manual-cache-release-20261004.json, release 0.7.1-rc.9, commit 0d370fb382e89b946d9351cf64175620a3222d62; Vercel deployment `dpl_CweXy3Y3RqLyFzuKBx3cii6bCvVD` reached READY/production and live page metadata verified as `0.7.1-rc.9`.
- evidence-reliability/parallel-iteration-20261004-rc8.json, source 33f20a998df002849cd1fab1b50076111ba37fd9.
- evidence-reliability/parallel-iteration-20261004.json (rc.7 recovery and 22-case registration).
- evidence-reliability/iteration-20261004.json (rc.6 semantic and numerical scope).

Latest iOS unsigned compile: [Codemagic](https://codemagic.io/app/6abea53218ce0d48448b19ba/build/6ac2b1767394575b200b1351), source `44c5ba10715cc52b27531452050f26026c563fab`, version 0.5.8+8. Xcode reported `Xcode build done. 70.5s`; the 64.2 MB `Runner.app` was packaged as an unsigned ZIP (SHA-256 `8a67a549b81b688fc8f9b5d8319839ab9b1e74c664d80dcad3c45f02142f85c9`). It is not an installable IPA. Signing, upload and device acceptance remain paused/pending.

## Current gate disposition

| Gate | Disposition |
|---|---|
| Installable artifact formats | Android debug APK available; signed iOS IPA absent (unsigned compile only) |
| Target devices installed/accepted | No recorded acceptance on either target phone |
| Difficult-reference model benchmark | Pending L3 |
| Native bounded TPS display | Rigid renderer active; rendered mesh acceptance pending |
| Numerical ETA | Uncalibrated; engineering deadlines are not measured device ETA |
| Repeated user acceptance | Pending L5 |
| Spending | Permanent zero spend; no card, paid-plan activation or new paid service |

Next substantive evidence should come from the existing APK on a physical phone and the difficult-reference corpus. The matrix is a status record, not a release authorization or completion claim.
