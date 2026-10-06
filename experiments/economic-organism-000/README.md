# Economic organism 000

A bounded, local experiment in evidence-based economic discovery. Read
[constitution.md](constitution.md) first. No business model is prescribed. The
copied [WBS](sources/AGSLAG-E0-WBS.md) and
[operating instructions](sources/AGSLAG-E0-AGENT-INSTRUCTIONS.md) provide lineage;
the latest zero-cash constitution overrides their injected-seed assumptions.

## Starting facts and authority

Initial experiment cash is **$0**. The proposed $50 owner seed is unreceived;
first earning $50 is an objective. Existing owner-stated approximately $380 of AI
subscriptions per 30 days are subsidy, not cash or measured unlimited capacity.
The resilient planning target is $600 eligible net contribution per 30 days.
No external revenue, demand, customer acceptance, recurrence or coverage is proven.

Internal research and reversible drafts can proceed within existing access.
Spending, account creation, outreach, publishing offers, contracts and payment
operations require scoped owner grants and verified adapters. No such live lane
is enabled here. Owner-supplied KYC, provider holding accounts and near-zero VCC
authorization are possible setup paths; no account has been created, and card
verification is neither owner capital nor revenue. Keep secrets out of records.

## Local CLI

Requires Python 3 standard library; no installation or live service is needed.
From this directory, select a persistent data directory explicitly:

```sh
python3 -m economic_organism --help
python3 -m economic_organism --data /tmp/e0-local-demo init
python3 -m economic_organism --data /tmp/e0-local-demo status
python3 -m economic_organism --data /tmp/e0-local-demo verify
python3 -m economic_organism --data /tmp/e0-local-demo public-read
python3 -m economic_organism --data /tmp/e0-local-demo freeze --id stop-1 --reason 'pause new commitments'
```

The example directory is disposable local practice data, not live economic proof.
Use subcommand `--help` for current arguments. Current commands include resource,
owner-seed-proposal, minutes, liability, hypothesis, evidence, decision, fund,
reverse, expense and revenue. Use stable `--id` values for retry deduplication.
A recorded proposal does not receive cash; recording a decision does not authorize
an external effect. `public-read` prints a narrow local view; it does not publish.

## Small architecture and current limits

```text
CLI -> ledger validation -> locked append-only JSONL
                         -> treasury/projection -> restart checkpoint
```

Events use integer cents and hash linkage. Records retain hypotheses, decisions,
resources, owner minutes, liabilities, allocations and freeze state. External
payment, communication and account-provisioning adapters are absent. A local hash
chain detects inconsistency; it does not establish independently trusted custody
or stop a filesystem owner rewriting the entire history.

Implementation is undergoing independent review. Receipt trust, transaction
validation/concurrency and restart consistency are known review concerns under
repair. A caller-supplied evidence label or digest alone must not be accepted as
independent settlement. Do not use this runtime to establish live revenue or spend
authority while those checks remain unresolved. Current code and subcommand help
are authoritative for arguments; this document does not assert checks have passed.

## Verification and economic gates

Targeted local checks belong in `tests/test_cli.py` and `tests/test_resources.py`;
their results establish only implementation behavior. The resource projection
checks passed (4 tests); run from this directory:

```sh
python3 -m unittest discover -s tests -p test_resources.py -v
```

Trusted settlement ingestion remains unavailable; independent receipt custody and
verification must precede any real revenue claim. See [reviews/acceptance.md](reviews/acceptance.md) for
independent criteria and current review status. Test fixtures must remain visibly
separate from live sources and must never become reported customer receipts.

| Gate family | Meaning | Current claim |
|-------------|---------|---------------|
| INFRA-G1..G7 | Original implementation proofs | Evolving checks; no blanket pass |
| E0-G0..G7 | Latest source economic proof gates | No live economic success established |

E0 gates separately cover mandate, safe lane, real demand, paid acceptance,
recurrence, repeated coverage, resilience and allocator learning. Offline tests,
commits and projections cannot pass demand/payment/coverage gates. Successor
sessions must reconcile authoritative cash and outstanding duties, recover freeze
and grants, and continue only the next permitted bounded action. Stop or hold when
no affordable authorized action qualifies; preserve unfavorable evidence.
