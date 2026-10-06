# Experiment 0 implementation evidence

## Scope and current economics

Latest owner instructions override the proposed injected-seed baseline: start
with zero cash and investigate earning the first $50 using existing AI access.
The $50 is proposed, unreceived owner capital. Revenue is zero. Approximately
$380 per 30 days of subscriptions is stated owner subsidy, not measured usage
or an independently verified bill. The resilient contribution target is $600.
No business model is prescribed. No account, KYC, payment, offer publication or
customer contact was performed by this implementation.

## Delivered local controls

| Control | Reported evidence |
| --- | --- |
| Constitution and authority | Independent interpretation matched zero-cash, scoped grants, owner labor and freeze boundaries |
| Ledger durability | Hash chain, event-ID deduplication, file locking, schema validation before durable writes |
| Economic conservation | Concurrent reservation and expense checks; invalid cents and unsupported events rejected |
| Allocation changes | Decision references, current allocation checks and reversal regression |
| Evidence boundary | Agent observations remain unverified; revenue ingestion fails closed |
| Freeze and obligations | New commitments blocked; ownerless thaw and unsupported liability settlement rejected |
| Checkpoints | Locked replay, atomic replacement, canonical-ledger version and tail hash |
| Public observation | Bounded public HTTP reads, real byte hashes, public-address and redirect checks |
| Resources and labor | Subscription baseline separated from usage; unknown rates remain unknown; owner minutes retained |
| Successor process | Fresh subprocess reproduced state, negative evidence, subsidy, obligations and absent grants |

Final integrated validation: `python3 -m unittest discover -s tests -v`
passed all 19 tests in 7.710 seconds, with zero failures. All Python files
remain below 350 lines; the largest is `ledger.py` at 267 lines.

One real public GET to https://example.com returned HTTP 200 and 577 bytes;
SHA-256: `25ddf2c883e0d1958ea971d279a7e4f0fd446724ee3db7db19dadabd4a62e484`.
This demonstrates a public read, not demand, accepted customer work or revenue.
Synthetic funds and loopback fixtures are test-only and cannot establish live
economic state. These checks are local evidence, not hosted CI or live payment
qualification.

## Gates and remaining boundaries

Original infrastructure proofs are named `INFRA-G1..G7`; the supplied updated
WBS economic gates are named `E0-G0..G7`. They are different acceptance claims.
The controls above are infrastructure evidence. A trusted settlement importer,
actual expenditure reconciliation and an operating mandate remain absent.
Revenue, thaw and liability settlement intentionally fail closed. No economic
gate for demand, paid acceptance, recurrence, cost coverage or resilience has
been demonstrated. The organism is not economically self-supporting.

## Concrete next owner grant to prepare

The initial proposed lane should use existing subscriptions, zero cash spending
and no bank provision. Name the owner-approved public channel, permitted
external actions, identity, duration, attention budget and stop conditions.
The owner need not choose a business model. Start the WBS live clocks only
after a concrete operating grant is approved. Until then, external offers and
contact remain unavailable.

Wallet onboarding is separate: provider-created holding accounts and owner KYC
are acceptable possibilities. A near-zero VCC may support authorization holds
only; a captured verification charge requires separate authority. Receiving
and spending eligibility must be verified in the chosen provider's actual flow.
Record onboarding labor. No wallet creation, funding, trading or unrestricted
signing is authorized by this proposed sheet.

## Final peer-review repair validation

After canonical intervention cleanup and corrected resource fixture:
`python3 -m unittest discover -s tests -v` completed24tests in2.706seconds,OK.
This single integrated pass covers zero-cash initialization, receipt fail-closed,
observation/retry resource accounting, allocation/decision validation, concurrent
reservations, freeze/unknown schemas, short-write recovery, fresh-session replay,
public-network adapter boundaries and canonical subsidy/intervention projection.
All are local/offline controls. Actual organism ledger was not mutated by fixtures.
Trusted live receipt ingestion, owner grant, commercial publication/customer demand,
payment, recurrence and economic coverage remain unproven/unavailable.
