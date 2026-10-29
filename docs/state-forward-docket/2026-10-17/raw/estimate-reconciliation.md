# HarnessDesk estimate reconciliation

2026-10-16. Reconciles `product-usability.md` and `engineering-completeness.md`; report-only change, no source edit/build/test. The ranges describe different deliverables and assumptions. They must not be averaged or added together.

| Deliverable | Engineering effort | Scope / acceptance |
|---|---:|---|
| First user-feedback slice | 16-46h, conditional | Native Mac only; one owned existing Forge session; trusted pair, actual history/live output, explicit control, one bounded prompt/original callback, cancel, close/reopen and no duplicate actor/prompt. Product report's4-12h integration/build +4-10h pairing/passive flow +8-24h focused control/recovery. |
| Acceptance-complete native core CVP | 74-148h | Engineering W0-W5: safe integration6-12h, connection/request reliability16-32h, prompt outcome/idempotency16-32h, useful transcript/context8-16h, host hardening12-24h, real Mac+iPhone/one-profile acceptance16-32h. Includes broader reliability/negative-control repairs and two native device surfaces; excludes full terminal/files, new-session, web, voice/APNs and final distribution work. |
| Engineering report's broader implementation + acceptance scope | 150-304h | W0-W10, including terminal/files, create-session, functional web/auth, optional voice/APNs and release work. Original range is retained as that report's model; it does not separately account for all management-required provider/daemon/Tunnel qualification. |
| Full current management delivery scope | 132-348h, provisional portfolio envelope | Product estimate: Mac feedback16-46h plus116-302h for functional web, BOTH Pages and Vercel, WorkOS/Access, persistent daemon/Tunnel, physical iPhone, terminal/files, voice/APNs, coverage/negatives and release. Broader than the engineering table in infrastructure/provider surfaces; overlapping packages must be reconciled against infrastructure report before a delivery budget is committed. |

## Agreed interpretation

Use **16-46 engineering hours** to plan the first narrowly scoped user-feedback workflow. It is defensible only under the stated assumption that installed Forge/control adapters substantially behave as historical witnesses did, the current Mac build route is recoverable within the allocated work, and repairs remain limited to that one workflow. The lower bound is not proof that current code is almost production-ready. Passive browse-only feedback can arrive earlier, but must be labeled passive browsing.

The feedback slice does not waive safe behavior: refresh/detach must not kill the relevant host task, responses must target the original operation, and close/reopen must not replay a mutation. If command outcome becomes uncertain, the slice must block blind resubmission and expose that uncertainty; it need not implement complete durable command reconciliation across all failure cases before feedback. If that minimal safe path cannot be made truthful, stop calling the slice accepted and re-estimate the affected repair. No broad release/coverage/iPhone/web acceptance follows from this first run.

Use **74-148 engineering hours** when requesting acceptance-complete native core behavior on Mac and iPhone with the engineering hardening and independent negative controls listed above. Calling both deliverables CVP without the qualifier caused the apparent discrepancy. They are alternative scope descriptions, not contradictory estimates of the same work.

For the full management objective, use **132-348h as an initial scope-complete planning envelope**, subject to reconciliation with the infrastructure lane. Retain150-304h as the engineering report's narrower bottom-up model. Do not average them, select the minimum, or add either total to the other. The wider management envelope has a lower low-end because its individual native repairs assume fewer failures; broader scope does not make that low-end a stronger prediction. A defensible baseline budget requires one shared work-package list with overlap removed after the first real Mac run.

## Total work versus critical path

```text
First feedback critical dependency chain:
exact safe candidate + Mac launch
  -> pair + one real Forge adapter
  -> passive exact session/history/live
  -> explicit control + prompt/callback/cancel
  -> close/reopen/no duplicate + operator text feedback

Acceptance-complete core:
shared safe baseline
  -> native connection + request-state interfaces
  -> uncertain-command reconciliation + transcript/context
  -> Mac+iPhone actual actor and negative controls

Rust hardening may run in parallel after baseline/interface agreement;
it must join before acceptance. Shared files remain single-writer.
Web and packaging can run independently after auth/API ownership is fixed;
provider/device/user waits remain dependency gates.
```

The16-46h feedback estimate is the sum of its three largely sequential work packages and therefore a reasonable engineering-time critical-chain estimate under its assumptions. It is not elapsed time: toolchain download, signing/install/device, provider, review and user-feedback availability can add waits.

The74-148h and full-scope totals are **total engineering effort**, not calculated calendar critical paths. The reports do not provide enough observed task durations, available staffing or resource scheduling to calculate a truthful critical-path finish date. Rust/web/packaging parallelism can reduce elapsed work time, but the integration/identity/control/device proof chain serializes and prevents linear worker-count speedup. No calendar promise is made here.

## Estimate refinement gates

1. Pin and integrate current PR2 file safety repair with additive lifecycle/context/Access changes; observe exact Mac app build/launch result.
2. Execute the single Forge workflow and inventory actual failures, preserving original pending-operation and actor IDs. Re-estimate only affected packages using the observed cause.
3. Merge product/engineering/infrastructure work packages into one dependency-and-owner ledger; include both hosted providers and daemon/Tunnel once each, then revise total effort and critical path separately.

These estimates do not authorize new execution or change the completed read-only audit boundary.
