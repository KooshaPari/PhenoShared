# Work breakdown, integration and critical path

Snapshot: 2026-10-17 UTC. Integrated source: `cd7d7023506e26cc5b2cd4eda90faa5503b8d03d`. This is a project-state audit, not product acceptance.

## Integration root cause and present resolution

Later-looking branches were siblings of an old native baseline rather than cumulative successors to the latest PR2 repair. The old Access/lifecycle trees omitted newer file-write/Git environment isolation and regression tests; PR9 packaging inherited obsolete Access PR8. Treating a PR number or detached checkout as a cumulative finish state caused the hazard.

The final candidate now composes exact PR2/11/13/14 ancestry, context, lifecycle, clean Access and web contract/shell using ordinary history-preserving merges. Packaging-only commits were replayed additively; old Access PR8 is excluded. PR2 files.rs and web/packaging subtrees retain the recorded exact-source checks. A test helper received only required sibling App fields. A flaky listener-release assertion was corrected to prove listener ownership rather than assume any later successful TCP connection was the old bridge.

```text
PR2 safety2d8406f -> PR11 refresh7160d55
  + PR4 context + PR6 lifecycle + PR10 clean Access
  + PR5/7 contract/auth shell + PR9 packaging-only replay
      -> earlier integratedcc8207d
      + PR13 decisions7a32878 through511893b
      + PR14 authorizationcae792b through399b1d9
          -> final receipt candidatecd7d702
```

This resolves composition in the candidate, not remote merging or installation. Retain exact file/ancestor evidence during final review. No force push, reset or tree replacement is required.

## Remaining packages and ownership

The original package estimates below remain planning envelopes; delivered W0/W1/W8 subparts are credited, but no unmeasured hour subtraction is invented. W0 safe composition is now done in the isolated candidate; its owner must still reconcile remote review/landing within applicable authority. W1 refresh and pending-decision source repairs are now done, while broad connection/recovery/UI acceptance remains open. W8 read-only authorization prerequisite is delivered; frontend/browser auth and runtime remain open.


Hours are engineer effort, including focused repair/validation, not observed durations. Estimates assume familiar engineers, private personal deployment and existing adapters largely working. No tests are authorized merely to repeat an already-green gate; new integrated source/defects justify appropriate verification.

| ID | Deliverable / owning surface | Dependencies | Hours |
|---|---|---|---:|
| W0 | Safe additive PR integration; one shared-file integrator | Incorporate verified PR11 head7160d55 on PR2 baseline | 6-12 |
| W1 | Connection, discovery, original-request and response recovery; Swift transport/browser/transcript | W0; PR11 and PR13 delivered/integrated; remaining runtime and broader recovery open | 16-32 |
| W2 | Stable prompt outcome/idempotency or safe uncertainty reconciliation; bridge/adapter + Swift contract | W0, W1 interfaces | 16-32 |
| W3 | Useful composed transcript, tool details, identity/provenance/context | W1 | 8-16 |
| W4 | Bounded host work, subprocess/frame limits, diagnostics, registry/readiness hardening; Rust | W0 | 12-24 |
| W5 | Real Mac+iPhone one-profile core acceptance and independent negative controls | W1-W4 | 16-32 |
| W6 | Terminal/files recovery and usable device workflows | W0, W1 | 12-24 |
| W7 | Negotiated create/new-session workflow | Core accepted, adapter support | 8-16 |
| W8 | Real read-only web client plus browser pairing/auth transport | W0, auth/API decision | 24-48 |
| W9 | Voice and APNs actual runtime qualification/polish | Core, device/profile configuration | 12-28 |
| W10 | Signed distribution/update/rollback, broad QA/coverage and user docs | Stable accepted feature set | 20-40 |

Operational subpackages are tracked inside the full-management budget, not added blindly to WBS totals: verify Vercel ownership/source/protection/alias; intended WorkOS login and independent auth gates; install/qualify bridge/Tunnel; deploy functional client to BOTH providers under applicable grants. Delivery audit's1-2h/1-2h/2-4h operational probes are conditional narrow checks, not complete product/runtime estimates. Its1-3day native qualification item is likewise an execution scenario after source readiness, not a replacement for device feature repairs.


## Dependency and concurrency model

```text
Exact safe candidate + current Mac launch route
  -> one paired Forge profile -> passive history/live
  -> explicit control + prompt/callback/cancel
  -> client close/reopen/no duplicate -> first user feedback

Native request/recovery interfaces -> transcript/context --------+
Host hardening (parallel after baseline) ------------------------+
                                                                v
                                    actual Mac+iPhone core proof
                                        |               |
                               terminal/files/new    voice/APNs
                                        |               |
Browser auth/API decision -> real frontend -> both providers -----+
Bridge packaging/private ingress -> daemon/Tunnel runtime --------+
                                                                v
                              coverage/independent QA/release
                                                                v
                                   six accepted delivery surfaces
```

Use one integrator for shared main/config/lifecycle/Cargo registration. Keep Swift transport/transcript coordinated so request-state and UI changes do not race. Web and packaging are independent after auth/API ownership is fixed. Reconcile active cross-session owners before dispatch and do not repeat completed green tests merely for progress. Failed/new integrated gates justify targeted verification.

The first workflow is largely sequential. Broader totals are total engineering effort, not a computed calendar critical path. More workers cannot divide serial identity/control/device proof linearly. Provider/device/profile/download/review/operator waits are separate elapsed dependencies.
