# Gaps, controls, and estimates

## Missing implementation and controls

Legacy `kit/adapters/command_bridge.py` and `skyvern_bridge.py` require actual worker commands; `kit/verifiers/example_placeholder.py` cannot certify a task. Mock workers are deliberate test doubles, not evidence of completed integrations. Candidate defaults must not silently use cloud browsers.

The broker's directory permissions and cooperative token validation do not enforce encryption or tenant IAM. Scope strings are stored rather than enforced. Raw CDP/viewer access could bypass an action policy. Missing target functions include authenticated gateway/principal checks on every command, encrypted immutable profile generations and tenant keys/mount lifecycle, consistent browser shutdown/flush metadata, heartbeat renewal, independent cleanup/revocation, generation compare-and-swap promotion, retention, and remote transaction reconciliation. Browser database branches must never be merged. A token cannot cancel a remote request already issued.

Runner readiness/startup accounting and final verification/termination order need completion. A worker's `contained=true` or cleanup declaration is not independent proof. Remote server-side workers must receive cancellation, not merely their client process. Known task/target mismatch in diagnostic history requires exact target source and acceptance truth to be reconciled before treating any result as success.

The screenshot/recording prohibition is absolute. Some original visual/desktop comparison goals cannot be qualified through screenshots here. Preserve those as unsupported/unqualified unless process-scoped CLI/file evidence can prove their outcomes. Do not weaken the policy to finish a benchmark.

## Effort, elapsed time and finish criteria

The following estimates come from the implementation audit, assuming stable access and a selected scope. They are planning judgments, not elapsed-time promises. This plan deliberately does not give a fictional overall completion percentage or calendar finish date. Diagnostics, model/server integration, remote reachability and operator feedback have different uncertainty. The fixed soak floor is 2h followed by 24h per finalist, separate from engineering effort, repeat count, setup and repairs. Capacity at 32 workers is contingent on memory/resource placement and safe controlled loads, not a promise.

Completion of current review: authoritative attach disposition or explicit unresolved terminal evidence, all permitted worker cleanup proven, consistent ledger/report and scheduler retirement only for verified_complete or explicit sunset/stop. Completion of CVP: approved operator task succeeds with independent truth, cleanup and usable handoff, then operator feedback. Completion of broader project: W01-W16/R01-R15 evidence and adopted owner/repo; scaling and intent changes remain explicit later decisions. Sunset requires an operator decision or agreed acceptance rule, preserved evidence and stopped scheduling; it is not inferred from tool failures.


| Lane | Engineering effort range | Dependency/confidence |
|---|---|---|
| Historical provenance audit | 1-4 hours | Finite local audit now exhausted; may remain unresolved |
| Attach qualification | 0.5-2 days | Explicit allowance, stable transport, fresh guards; medium-low |
| Whole-browser resources | 1-3 days | Working browser path, startup/terminal accounting; medium-low |
| One valuable public workflow | 1-3 days | After attach and applicable site allowance; medium-low |
| General public tasks | 2-5 days | Valid verifiers/targets, working runtime; medium-low |
| Both autonomous adapters | 3-8 days | Actual packages/model endpoint/pins; low |
| Matched comparison | 2-5 days | After adapters and runtime, plus actual trial elapsed time; low |
| Todo persistence resolution | 0.5-1 day | Operator target/acceptance decision; medium |
| Production broker controls | 3-6 engineer-weeks | Selected ownership and security architecture; low |
| Viewer/takeover | 2-4 engineer-weeks | Enforced identity/session/lease boundaries; low |
| Artifact lifecycle | 1-2 engineer-weeks | Atomic output, policy/retention/recovery; low |
| Packaging/usable handoff | 2-5 days | Stable accepted CVP path; medium-low |
| Desktop/traversal/retrieval expansion | Not responsibly estimable | Selection and qualification missing |

Lanes overlap and depend on one another; do not add these into a calendar total. The operator feedback interval and model/resource availability are external elapsed time.
