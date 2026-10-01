# Source variants and hosting cleanup — 2026-10-01

The user's 0.5.x work remains part of the active browser source. A newer prerelease number is not evidence that native-alpha or guidance-quality milestone acceptance has passed.

| Variant | Treatment in current web candidate |
| --- | --- |
| 0.5.1 | Earlier diagnostics/reliability lineage, retained in recorded release history. |
| Supplied 0.5.2 ZIP | All 35 top-level public files represented: 16 byte-identical, 19 revised; no missing HTML IDs. Private replay UI remains consent-gated. |
| Supplied 0.6.0 ZIP | All 34 top-level public files represented: 15 byte-identical, 19 revised. Old editor-pack control IDs and encoding helpers were replaced by the 0.7 template pack. |
| Recovered 0.7.0 | Separate spin, selected pose and final-hold clips retained with clean original/reference/cutout. |
| 0.7.1-rc.1 | Reconciled above branches with lifecycle, tracking persistence, mesh safety, mask scoring and matched replay snapshot work. |
| 0.7.1-rc.2 | Bounded cache writes; Git-backed deployment; actual cloud-browser synthetic-fixture smoke. |
| 0.7.1-rc.3 | Replay version reads page metadata; README identity/deployment instructions corrected; variant inventory persisted. |
| Native PR 175 | Separate Flutter source/build track. No APK/IPA delivered. |
| Vercel project v4.8 name | Hosting identity only. Continues serving updated source on the existing origin. |

0.5.2 replay helper replacements: canvasDataURL -> imageDataURL; debugMaskDataURL is incorporated in PoseCoach.privateReplay's snapshot segmentation; buildPrivateReplayReport -> buildPrivateReplay; exportPrivateReplay -> consent-gated cameraReplay click handler and downloadJSON. The old test-only global hook is not a public product requirement. Current replay includes reference/live media, per-media hashes, separately timestamped body evidence, registration and state transitions.

0.6 editor pack replacements: makeEditorPack -> makeTemplatePack; createEditorPack/encodeRange -> segment-aware PoseRecap.create. Cancel, individual saves, clean original, and multi-file editor handoff remain available. The rc.2 browser run produced three silent clip links and seven total assets; this does not establish physical-phone or Instagram acceptance.

The audit found and fixed a stale hardcoded rc.1 replay identity and README instructions that still directed users toward another ZIP-named project. This is source reconciliation, not a claim of full behavioral equivalence or model quality. File-level SHA evidence is in evidence-reliability/variant-reconciliation.json.
