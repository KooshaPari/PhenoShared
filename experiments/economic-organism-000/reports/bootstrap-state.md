# Persistent bootstrap state

This is the actual zero-cash experiment record, not a synthetic test fixture.
Commands (experiment directory):

```sh
python3 -m economic_organism --help
python3 -m economic_organism --data state/organism init
```

Initialization preserves an existing ledger; no reset or injection was performed.
Mission and authority remain governed by constitution.md. No grant, account, customer
contact, payment, or card authorization was executed.

| Field | Recorded value |
|---|---|
| Actual / available / reserved cash | 0 / 0 / 0 USD cents |
| Received owner capital / verified external revenue | 0 / 0 USD cents |
| Proposed seed | 5000 USD cents, unreceived |
| AI baseline | Owner-stated 38000 USD cents/30d subsidy |
| Measured model/compute usage and verified bills | Unknown; no measurements invented |
| Owner interventions | None recorded; historical duration/rate unknown, not reconstructed |
| External grants | None; deny by default |
| Next safe action | local-read-only |
| Initial event count | 1 |
| Initial ledger tail | `11609018167dfc16b9d900b1876b30b57c3ef8fbff456e86ab3444e18d62cc05` |
| Initial ledger file SHA256 | `b6532562c77cf1670be0a0c952e7ac10cfb4475e306bab5c3592261d2c3987e0` |
| Initial restart file SHA256 | `867d8f5d4600fe73f60b47f4ada3d2632f2d579a233b9a14ee10f04ba9783d94` |

Zero recorded owner minutes/cost describes an empty intervention ledger, not proof of
zero historical owner effort. Subscription access is not unlimited or received cash.
Initialization establishes persistence only; economic demand, revenue, recurrence and
coverage remain unproven. Hashes below identify this bootstrap snapshot; later append
operations legitimately change the tail and derived projection.
