# Timing assumptions and estimate interpretation

Snapshot: 2026-10-17 UTC. Integrated source: `cd7d7023506e26cc5b2cd4eda90faa5503b8d03d`. This is a project-state audit, not product acceptance.

## What the ranges mean

| Deliverable | Engineering effort | Definition |
|---|---:|---|
| First user-feedback workflow |16-46h conditional | One Mac, one existing Forge session; pair/read/live/control/bounded prompt/original callback/cancel/reopen and focused repairs |
| Acceptance-complete native core |74-148h | W0-W5 across Mac+iPhone, broad recovery/command reconciliation, useful output, host hardening and independent controls |
| Detailed broader engineering model |150-304h | W0-W10 implementation and acceptance model; not every management-required hosting/daemon gate separately enumerated |
| Full management delivery envelope |132-348h provisional | Product model including both hosts, WorkOS/Access, daemon/Tunnel, phone, files/terminal/voice/APNs, coverage/release |

Do not add or average these alternatives. The broader management model's lower minimum reflects optimistic per-package repair assumptions, not evidence that extra scope is cheaper. A budget must be deduplicated against operational packages before commitment.

## Credit delivered work without false precision

Since the initial estimates, safe source integration, refresh preservation, pending-decision retention/correlation and a read-only authorization prerequisite are delivered in the candidate. These remove concrete implementation subwork. The estimate reports did not assign separate measured hours to those subparts, and runtime work remains, so there is no defensible exact subtraction. The ranges above are retained as conservative planning envelopes pending first actual workflow, not described as all-new work still to be implemented. No calendar promise or percentage-complete follows.

A revised package forecast should report old range -> new range and the observed source/validation cause. Do not reduce estimates simply because a PR opened, source reviewed, tests ran or a scheduler emitted status. Do not equate6targeted Swift tests with whole-device acceptance.

## Assumptions and uncertainty

Assume a familiar engineer, private personal deployment, no new multi-user backend, and existing adapters broadly behaving as historical witnesses did. The narrow feedback path must keep safe ambiguity handling; it may block uncertain resubmission and require host inspection rather than implement complete durable reconciliation first. If the minimal safe path fails, withhold acceptance and re-estimate that repair.

Major uncertainty is real adapter lifecycle behavior, current Mac toolchain/launch, physical phone, keyboard/IME/accessibility, actual interrupted transport, profile/install/APNs, provider permission and user feedback. Secrets retrieval is solved; executing profile/config/delivery work is still necessary. Time waiting for provider/device/user access is not included as engineer effort.

First feedback is4-12h candidate/Mac route +4-10h trusted passive pairing/session +8-24h bounded control/recovery and feedback. Those largely serial packages yield16-46h under the assumptions. The broader acceptance estimate74-148h totals six packages; Rust hardening can partly overlap but joins before acceptance. No staffed resource schedule exists to calculate a truthful calendar finish date.

## Refinement checkpoints

1. Start fromcd7d702 and prove current Mac app build/launch, rather than revisit solved branch ancestry.
2. Complete the one-Forge workflow and count actual failures with exact actor/request IDs.
3. Deduplicate product, engineering and operations into one owner/dependency ledger. Include both web providers and daemon/Tunnel once each.
4. Revise affected ranges using observed fixes and access outcomes. Keep external waits and acceptance gaps explicit.

No Windows/Linux/Android/Watch, public SaaS, paid relay or rich preview renderer is included. New requirements or adapter incompatibilities can exceed the provisional range.
