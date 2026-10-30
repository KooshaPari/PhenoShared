# Evidence ledger and limits

Snapshot: 2026-10-17 UTC. Integrated source: `cd7d7023506e26cc5b2cd4eda90faa5503b8d03d`. This is a project-state audit, not product acceptance.

## Current integrated source

PR12 source freeze: **cd7d7023506e26cc5b2cd4eda90faa5503b8d03d**, pushed remote verified by integration owner and checked locally as this doc branch base. The source candidate was clean at handoff. This documentation branch adds only the state set; it does not alter product source.

| Source/gate | Evidence | Limit |
|---|---|---|
| PR2 safety |2d8406f retained; files.rs byte-identical and assertions preserved | Candidate integration, not release |
| PR11 refresh |7160d55 ancestor; baseline real-WebSocket fixture fails4 intended lifecycle expectations, candidate1test0fail0.675s | No actual UI/actor/device continuity |
| PR13 decisions |7a32878 exact ancestor through511893b, includesa2b2f84;5focused tests | Deterministic sender; no durable process restart or actor acknowledgment |
| PR14 read-only |cae792b exact ancestor through399b1d9;3new authorization tests and native controls | No browser route/AuthKit verifier/provider runtime |
| Combined Swift at final candidate |6/6:decision5+refresh1;2suites,0failures,0.312s | Package/model/real-WebSocket fixture, not app build or UI |
| Combined impacted Rust |8/8:readonly3,nativeACP2,control1,lifecycle2 | Targeted affected checks, not fresh full27test run |
| Earlier integrationcc8207d |27bridge tests green;6packaging tests green | Earlier integrated source; do not relabel all27 current |
| Formatting/safety |git diff --check passed; PR2 assertions/web/packaging invariants retained | Not coverage or runtime |
| Independent review |Bounded PR13/14 source review approved; PR14 no actionable findings in reviewed scope | Retains actual transport/browser/auth/runtime limits; not whole-product certification |

Tracked receipts: [integration](../../integration/safe-candidate-20261016.md), [refresh](../../sessions/20261016-session-refresh/01_RESEARCH.md), [decisions](../../sessions/20261016-decision-delivery/01_RESEARCH.md), [authorization](../../sessions/20261016-web-readonly-authorization/01_RESEARCH.md). Authoritative project contract: [client contract](../../CLIENT-CONTRACT.md); historical [acceptance matrix](../../qualification/ACCEPTANCE-MATRIX.md).

Decision RED was an explicit eager-removal regression mutation, not an unmodified baseline run. Four tests returned green after restoration; a fifth disconnected-preflight case was then added and final focused5passed. Submission success means transport submission, never presumed actor application.

## Provider and URL evidence

| Surface | Exact observation | Conclusion |
|---|---|---|
| Cloudflare Pages |Deploymente73cffeb-d4e5-4944-959f-38ccc3291625, source7c08db0e57d9adc064785220bbb341251166cf09, success2026-10-16T23:28:21.668925Z | Configured auth shell available, not session browser |
| Pages config/WorkOS |Public client ID configured in both Pages buckets and exact match to HarnessDesk Preview in Phenotype Staging; build+4shell tests passed | Prior missing-ID config repaired here; no secret value included; app login still unproven |
| Old user Vercel URL |Unique6m8zcktb8, JSindex-CfR1BKHO.js, supplied client ID absent and Not configured compile-folded; bundle SHA256f0c3266db79483c28c3821ee1e413b771639923e26bbcc557591d5240dfeb687 | User saw real old production build; CF fix could not alter that URL |
| Vercel project gates |CLI auth verified; ssoProtectionall; link.productionBranchmain; rootweb | Generic CLI authentication is not the current deployment failure |
| Vercel preview config |Persistent public ID set only Preview environment, branchpreview | Configuration update alone is not a delivered preview |
| Explicit preview attempt |dpl_KBRU9KnLLQwBaLBihT2jGuCcsjw2, source7c08db0; TEAM_ACCESS_REQUIRED/isVerifiedfalse, authorplaceholderkoosha@example.com | BLOCKED commit-author authorization; no working replacement preview; old production unchanged/gated |
| Vercel connector |403 separately observed | Distinct connector-access limitation, not proof CLI is unauthenticated |

No repeated retry or identity spoof is authorized by this report. Do not rewrite history merely to bypass author verification. The correct Access hostname remainsvercel-preview.pheno.studio; Cloudflare preview ispreview.harnessdesk.pheno.studio. WorkOS app identity, Access route identity and paired device authorization are separate gates.

## Historical receipts retained, not promoted

| Receipt | Established then | Does not establish now |
|---|---|---|
| Ubuntu36924018021 |13bridge tests | Current full integrated source |
| Apple36924026034 |12reported package tests, opt-in actor skipped; unsigned targets | Physical device/live UI/APNs/voice |
| Apple37052522843 |16reported tests including4VirtualCodex; unsigned targets | Real Moshi/native interaction |
| Simulator37054891391 /5b9a9d7 |Unsigned install/launch, exact process survival15s, owned cleanup | Human usability, actor continuity or physical phone |
| RestartRED37063265336 -> GREEN37063735589 /fc32a87 |Synthetic Swift kill/restart cursor+projection, one prompt/session, no auto-resend | Actual device suspend/actor/terminal continuity |
| Isolated Forge/KCode model witnesses |Original question/permission allow/reject/cancel and retry behavior then | Every installed current adapter/UI/device profile |

No current85% coverage report, signed release/update/rollback proof or six-surface accepted record is established. A missing historical device receipt does not prove today's hardware absent. A process check that saw heartbeat but no bridge/cloudflared at audit time does not prove perpetual service absence; current service runtime remains unaccepted.

## Management evidence

Heartbeat report-classification repair passed9fixtures, per coordinator. This qualifies the reporting repair only. Scheduler launches, quiet ticks, status output and successful audit writing are not product acceptance. The project continues until accepted delivery or explicit operator sunset.

## Snapshot transfer

SNAPSHOT-MANIFEST.json enumerates this final Markdown set with per-file SHA256, exact source freeze and provenance. SHA256SUMS covers Markdown plus manifest; self-hash is intentionally excluded. The separate PhenoRegistry publisher must mirror these exact Markdown bytes under one authoritative destination and retain source doc commit/hash proof. PDF hash/render/text validation is delivered as a separate artifact receipt to avoid circular manifest hashing.
