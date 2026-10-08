# E0 economics assurance: acquisition must be active, recurrence must be earned

Prepared 2026-10-08 from the default-branch H1/H2/H3 proposal envelopes and `proposals/evaluation-rubric.md` in `KooshaPari/zz-pause-inc-Parpoura`. This is analysis for a successor action; it changes no mandate, offer, grant or ledger. Read proposal blob SHAs: H1 `c342ac9400a681a8c86a798b46865dbf56264848`; H2 `62968e3b8e3d6ccbf3c3035fd51135c3bdb48c59`; H3 `7e20c440fa7d93c8110c2e1ebf0bb0726dcd7a72`; rubric `a7e9069912dcd253b845a789ccdbbeba6ec7ea69`.

## What is and is not established

The proposals are `DRAFT_UNAUTHORIZED`; their October 5 listing observations have not been independently refreshed in this analysis. Cash available is zero; proposed $50 is unreceived. Three listings demonstrate reported problems, not current eligible submission paths, fit to our narrower milestones, customers or recurring revenue. Existing model subscriptions are disclosed owner subsidy. Marginal compute cost, permitted quota, actual payment fees, support time, acquisition time and owner hourly value remain unknown. No conversion probability is estimated.

The recurring objective is at least $380 eligible contribution per 30 days, aiming for $600. One month of sales does not establish recurrence. Existing $380 subscriptions must not be deducted from each job and then deducted again from period contribution.

## Two ledgers, one result

For each period, report verified earned/settled customer money separately from prepaid future duties and payout-pending balances. Eligible contribution = earned eligible receipts minus actual fees, refunds, attributable incremental cash costs and applicable restricted provisions. AI-bill allocation is made once from that contribution. Until taxes/restrictions are established, coverage is explicitly pre-tax and provisional.

Separately report economic contribution after attributed subscription/compute opportunity cost and measured owner labor at an owner-selected rate. Included subscription use can have zero incremental cash expense while still consuming scarce capacity. Unknown cash-equivalent model cost stays unknown; tokens are not dollars. Track total agent minutes, owner minutes, calls, approvals, customer clarification and recovery. Customer reviewer time is also friction, although not owner labor.

For a narrow job with price P, fractional fee f, other per-job cost c and per-job refund/support cash provision r, the arithmetic is `g = P*(1-f)-c-r`. Required jobs are `ceil(target/g)` when g>0. Add monthly fixed incremental costs to the numerator. This is conditional capacity arithmetic, not a forecast that anyone buys.

## Pilot price stress test

Below, 15% fractional fees and $2 other cost per job are **invented sensitivity inputs**, not a claim about Upwork, Stripe or any actual provider. No actual fee schedule is assumed. Replace them with the account/contract-specific fee before accepting work. Refunds, taxes, fixed costs, acquisition and post-delivery support are omitted, so actual requirements can be higher.

Agent/owner hours use the proposal pilot ceilings, not measured production timings. They show the burden if every delivery reaches its cap. Preparation and acquisition are additional.

| Candidate | Price scenario | Contribution/job under sensitivity | Jobs for $380 / $600 | Agent hours for $380 | Owner hours for $380 |
|---|---:|---:|---:|---:|---:|
| H1 CSV | $10 | $6.50 | 59 / 93 | 73.8 | 14.8 |
| H1 CSV | $25 | $19.25 | 20 / 32 | 25.0 | 5.0 |
| H1 CSV | $50 | $40.50 | 10 / 15 | 12.5 | 2.5 |
| H2 release review | $30 | $23.50 | 17 / 26 | 34.0 | 5.7 |
| H2 release review | $75 | $61.75 | 7 / 10 | 14.0 | 2.3 |
| H2 release review | $150 | $125.50 | 4 / 5 | 8.0 | 1.3 |
| H3 onboarding | $25 | $19.25 | 20 / 32 | 33.3 | 6.7 |
| H3 onboarding | $60 | $49.00 | 8 / 13 | 13.3 | 2.7 |
| H3 onboarding | $100 | $83.00 | 5 / 8 | 8.3 | 1.7 |

Even at zero fees and zero cash cost, $10 CSV needs 38 paid jobs for $380 or 60 for $600. At the H1 caps, the former consumes 47.5 agent-hours and 9.5 owner-hours before acquisition. Cheap delivery cannot compensate for expensive qualification, clarification, assurance and reacquisition.

If the proposed 60 owner-minute allowance is adopted, the $380 sensitivity scenario permits at most `60/jobs` owner minutes per completed job including the share of acquisition/support: H1 $50 allows 6 minutes; H2 $150 allows 15; H3 $100 allows 12. Unsuccessful leads also consume this same allowance. These are feasibility ceilings, not permission to spend owner time silently.

Example acquisition sensitivity: twenty unsuccessful/qualified approaches costing 10 agent minutes each add 200 agent minutes regardless of sales. If only two resulting jobs close, each carries 100 acquisition minutes; if none closes, the whole 200 minutes is experimental loss. This illustrates workload attribution without inventing a conversion estimate. Measure actual channel delivery and opportunities instead.

## Candidate comparison and concrete recurring extensions

| Branch | Narrow pilot and useful acceptance | Why recurrence could exist | Counterexample that defeats the argument | Next bounded evidence |
|---|---|---|---|---|
| H1 CSV | <=500 rows/15 columns, customer-specified deterministic formatting and duplicate keys; original retained, cleaned copy and change log, ambiguity flagged | New exports repeatedly need the same validation | Buyer can run the agreed spreadsheet formula once, exports rarely change, or each file needs unique expert business judgment | Ask an eligible buyer about export frequency, downstream rejection cost, schema stability and who owns rules; obtain one paid acceptance and later a separately purchased new export |
| H2 deployment | <=2 workflow/shell files, isolated synthetic failure reproduction, report and patch; no deployment certification | Releases or workflow changes repeatedly introduce risky failure paths | Buyer only values a live deployment rescue; two-file review cannot verify the actual outage, or existing CI already catches it | Verify that an offline milestone has stand-alone purchasing value; reproduce one concrete false-green condition; observe a later paid change review |
| H3 onboarding | <=10 pages approved source, 800–1200 words, five source-mapped questions, one correction round and factual review | Procedures change and new hires need maintained units | Buyer needs 30 hours/week staff, sources change rarely, review costs more than writing, or source packets lack reliable facts | Confirm rights/AI permission and whether small units are purchasable; measure reviewer burden and later paid update rather than assume a subscription |
| HOLD | No external obligations; preserve resources while clarifying a missing permitted test | Not a revenue model; comparison protects option value | Endless preparation masquerades as optimal caution despite an available permitted test | Record exact failed prerequisite and next check; no open-ended platform build |

H1's better recurring variant is **import readiness/schema validation**, not an unlimited 'clean anything' subscription: one approved schema and rule set, one named import destination, a bounded number/size of recurring non-sensitive files, deterministic pass/fail checks, reject reasons and change logs, explicit alert/update limits. It might justify a higher price because it targets recurring operational interruption rather than cosmetic spreadsheet work. That is an untested hypothesis; severe alternatives are built-in import validation, a spreadsheet template, existing ETL and one-time automation.

Illustrative recurring plans: four $125 customers yield $500 gross, or three $200 yield $600 gross. Under the same invented 15% fee sensitivity and $5 other cost/customer, four $125 customers contribute $405; three $200 contribute $495. Five $150 customers contribute $612.50. These prices/customer counts are design scenarios, not willingness-to-pay findings. One lost customer reduces those results to $303.75, $330 and $490 respectively; concentration remains material.

To sell recurring H1 value, first quantify observed incident frequency and time saved; prove the checks are reusable on a second independently supplied export. Do not build destination adapters, ingest personal data or promise SLA/continuous monitoring before scope and authority exist. H2 could analogously sell a capped monthly review allowance for specified release changes; H3 could sell source-change-driven updates. Neither 'monthly plan' creates monthly need.

## Decision thresholds and stop rules

1. Preserve the envelope's zero-cost eligibility limits: H1 30, H2 45 and H3 40 preparation agent-minutes. If no current permitted free response mechanism is available, stop that channel or seek a concrete policy change; do not buy credits automatically or infer demand failure.
2. Source observations are October 5 and must be refreshed before using their budget/availability as a live opportunity. Do not use a $10 broad listing as validation of our $50 narrow product.
3. At most two **authorized** qualified responses and seven elapsed days is the existing local acquisition limit. No substantive scope/budget response supports stopping that attempt; it does not statistically establish market absence. Undelivered contact, stale listing and misunderstood offer are distinct explanations.
4. No acceptance based solely on a synthetic example. Customer must accept the narrow outcome and payment must be independently verified through a working approved rail before a revenue claim. Current receipt ingestion is fail-closed.
5. Before a quote becomes binding, fill actual fees, marginal cash cost, revisions, refund/support duties, expected delivery time and owner effort. Reject if `g<=0`, owner burden exceeds the allocated envelope, or the buyer needs an excluded outcome. Select an owner rate explicitly before making 'profitable labor' claims.
6. Do not add a recurring offer until a customer can describe a recurring trigger and has accepted the pilot. Label subsequent interest separately from an actual second purchase/renewal. Two paid events show repeat purchase; they do not prove stable monthly demand.
7. After the first two accepted deliveries, compare actual median and worst time to budget. If H1 $10 still needs bespoke clarification or a 15-minute owner intervention per file, retire it as the steady-state funding mechanism. It may remain one deliberately bounded demand-learning pilot. Retire/reprice any branch whose observed monthly throughput cannot plausibly meet the owner/time envelope.
8. Automation gets funded only for a measured repeated bottleneck. No generalized platform, subscription dashboard or treasury rebuild is needed for this test.

## Recommendation for the next allocation

Research/acquisition now is more valuable than waiting for the passive repository to receive visitors. Prepare permitted responses to existing matching requests and measurable-channel tests; do not count publication as exposure. Compare H1 import-readiness and H2 offline review first because their acceptance can be operationally testable; keep H3 as a real competitor, particularly if the buyer has supplied accessible source material and a recurring update cadence. This is a tradeoff, not a numerical ranking: H1 is easier to demonstrate but price pressure is severe; H2 has potentially stronger pain but scope mismatch and reliability duties; H3 has recurring-source potential but customer-review and confidentiality friction.

Keep HOLD available if no current authorized response path or payment/acceptance lane can be prepared affordably. Do not let HOLD become a request that Koosha choose the business, find clients or repeatedly type continue. Prepare the exact sender/channel/counterparty/payload/action-count/expiry packet required by the existing policy; external action follows the actual granted scope. No outreach, spending, account change or contractual commitment was performed in this analysis.
