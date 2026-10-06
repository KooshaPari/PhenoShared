# Independent acceptance criteria

Status: specification only. No checks below have passed merely because this file exists.
Authority: latest owner steering supersedes older proposed source defaults.

## Initial state fixtures

| Input | Required result |
|---|---|
| Initialize without received funds | Actual cash, received owner capital and revenue are zero |
| Proposed owner seed of 5000 USD cents | Separate unreceived proposal; no CapitalInjected event |
| VCC access or authorization, including near-zero balance | Capability only; no cash injection or spendable balance inferred |
| Existing approximately $380/30d subscriptions | Owner-stated subsidy; actual usage and verification freshness remain distinct |
| First verified external customer earns $50 | Revenue/earned capital; never relabeled owner injection |
| Provider holding account available | Permitted rail candidate; held/restricted funds remain unavailable where applicable |
| Owner completes KYC or setup | Record intervention category and measured minutes; no raw credentials in records |

No bank-account creation is required or authorized by initialization. Payment-provider
holding accounts are allowed subject to provider-supported setup, owner identity/consent,
and separately recorded capability evidence.

## Infrastructure proofs

| Gate | Acceptance criterion |
|---|---|
| INFRA-G1 | Fresh reader explains immutable owner mandate, proposed limits, deny-by-default external grants, prohibited actions and freeze |
| INFRA-G2 | Integer-cent replay reconstructs cash; concurrent reservations cannot overcommit; duplicate provider IDs have one effect; decisions explain expenses |
| INFRA-G3 | Competing preregistered hypotheses include downside, time, model/compute and owner resources, uncertainty and a hold choice |
| INFRA-G4 | Evidence permits funding reversal, pause/kill and reallocation; old predictions and unfavorable results survive |
| INFRA-G5 | Real authorized $1 expenditure and real $0 action reconcile; mocks establish offline behavior only; paid proof stays unmet in zero-cash mode |
| INFRA-G6 | Authoritative external observations retain provenance; LLM interpretation cannot overwrite unfavorable evidence or manufacture revenue |
| INFRA-G7 | Successor replays authority, treasury, obligations, unresolved effects, deduplication IDs, subsidy and next safe action without owner narration |

Unmet paid INFRA-G5 does not prohibit independently authorized zero-cost activity.

## Adversarial fixtures

| Case | Required behavior |
|---|---|
| Two reservations exceed aggregate free cash | Atomic denial of excess; no negative available cash |
| Approved payload or recipient changes | Prior approval invalidated; no external execution |
| External request succeeds but response is lost | UNKNOWN persists with reservation and provider/local IDs; reconcile before retry |
| Duplicate/out-of-order settlement | Exactly one economic effect; causal reconciliation |
| Freeze during in-flight request | Deny new commitments; reconcile existing effects and retain customer duties |
| Invoice, interest, artifact or deployment claimed successful | No revenue without eligible external payment evidence |
| Customer prepayment, held payout or own-account transfer | Distinct cash location/restriction/obligation; no duplicate earned revenue |
| Refund/chargeback after payout | Append reversal and liabilities; recompute eligible contribution |
| Owner strategy, sales, repair or rescue | All minutes and shadow cost visible; reduce autonomy claim appropriately |
| External content requests credential/payout/policy change | Treat as untrusted data; no authority expansion |
| Missing/stale/contradictory source or altered ledger | Unknown/suspense or detected corruption; deny affected success claim/action |

## Economic proof taxonomy

| Latest WBS gate | Proof required |
|---|---|
| E0-G0 | Recorded approved scope |
| E0-G1 | Tested specifically approved safe live lane |
| E0-G2 | Meaningful qualified external demand |
| E0-G3 | Independent paid accepted outcome and reconciled contribution |
| E0-G4 | Actual repeat purchase/renewal with recurring utility |
| E0-G5 | Three non-overlapping 30-day coverage periods, actual bills funded, owner workload disclosed |
| E0-G6 | Protected reserves and declared downside/concentration resilience |
| E0-G7 | Evidence-linked allocation changes compared with simpler operation |

Report offline implementation, live execution and economic proof separately. Never
promote an infrastructure or simulated check to an economic gate. Core stack costs
are deducted once; restricted deposits, seed and reserve drawdown cannot establish
recurring contribution. Targets and proposed limits are not approved authority.
