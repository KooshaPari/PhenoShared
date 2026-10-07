# Prototype implementation decisions

| Decision | Selected behavior | Source / status |
|---|---|---|
| D-P01 | Build an interactive static V1 application, not the specification ZIP as a site. | User accepted the proposed Drop demonstrator. |
| D-P02 | No API key, external runtime dependency, active network acquisition or real-email delivery in the demo. | Explicit prototype deployment profile; not a change to operated V1 requirements. |
| D-P03 | Lightweight TypeScript + DOM; shared pure rule and state modules. | PRD permits Next.js or equivalent and shared TypeScript. Package registry was unreachable; installed compiler used. |
| D-P04 | F7 retailers and FS2 seed stores remain separate, synthetic scenario data explicitly labeled. | Source PRD pp20–21 and reconciled baseline. |
| D-P05 | Any-drop uses the last committed qualified low, not a price rebound; target/restock reasons can share one event. | Working clarification of PRD p14; prior Python reference parity. |
| D-P06 | Date-only expiry is inclusive in a named timezone, windows are calendar days, a title change does not change schedule revision. | Source WA-02 and reconciled working implementation rules. |
| D-P07 | No arbitrary wallet-code input; only a fixed nonredeemable demonstration string. | Safe deployment restriction. WA-05 encryption/auth is not claimed. |
| D-P08 | Imported/persisted data is validated; failures keep the prior browser record untouched and offer an explicit recovery/reset. | New implementation detail supporting data integrity. |
| D-P09 | Progress states stay separate: source trace, partial demonstration, verifier result, build identity, live qualification. | Owner traceability message; corrected I06. |
| D-P10 | One latest self-reported purchase assertion per saved item; repeat alert confirmations do not multiply savings. | New implementation clarification to avoid a misleading savings ledger. |
| D-P11 | New currency/variant contradictions cannot be “approved away” by an operator correction. | PE-02, SF-05 and OP-02 fidelity. |
| D-P12 | Qualify source reads separately from UI state. No generic page price becomes an exact-size stock claim. | Actual bounded live inspection; source contracts PE-02 and SF-05. |

No new paid services, production account, real membership connection, actual email delivery or purchase authority was created. V2/V3 exclusions remain enforced by absent capability rather than a hidden UI toggle.
