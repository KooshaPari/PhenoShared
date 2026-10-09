# Synthetic catalog audit — E0 demonstration
Demonstration only: fictional inputs, not customer results or measured accuracy. No storefront changes. Reference specifications are supplied facts for this exercise, not independently verified product claims.

## Source records
| Row | SKU | Specification | Price |
|---|---|---|---|
| S01 | CAT-001 | Cotton tea towels; 2-pack; 100% cotton; 40 × 60 cm | USD 18 |
| S02 | CAT-002 | Steel bottle; 750 mL; hand-wash only | USD 24 |
| S03 | CAT-003 | Speaker; IPX4 splash resistance; not rated for immersion; 8-hour stated battery | USD 35 |
| S04 | CAT-004 | Bamboo organizer; 25 × 12 × 10 cm | USD 22 |
| S05 | CAT-005 | Glass jars; 4-pack; 500 mL each; lids included | USD 28 |
| S06 | CAT-006 | Umbrella; black; 320 g; manual opening | USD 19 |
| S07 | CAT-007 | Felt sleeve; devices up to 13 inches; charcoal | USD 16 |
| S08 | CAT-008 | Lamp; USB-C input; cable included; adapter excluded | USD 39 |

## Listing export
| Row | SKU | Specification | Amount | Currency |
|---|---|---|---:|---|
| L01 | CAT-001 | Cotton tea towels; 2-pack; 100% cotton; 40 × 60 cm | 18 | USD |
| L02 | CAT-002 | Steel bottle; 750 L; hand-wash only | 24 | USD |
| L03 | CAT-003 | Waterproof speaker; safe for submersion; 8-hour battery | 35 | USD |
| L04 | CAT-004 | Bamboo organizer | 22 | USD |
| L05 | CAT-005 | Glass jars; 6-pack; 500 mL each; lids included | 28 | USD |
| L06 | CAT-006 | Umbrella; black; 320 g; manual opening | 19 | USD |
| L07 | CAT-006 | Umbrella; black; 320 g; manual opening | 19 | USD |
| L08 | CAT-008 | Lamp; USB-C input; cable included; adapter excluded | 39 | Unknown |

## Findings
| ID | Listing → source | Finding | Proposed resolution |
|---|---|---|---|
| F01 | L02 → S02 | 750 L contradicts 750 mL | Propose 750 mL; preserve exported value in audit |
| F02 | L03 → S03 | Immersion claim contradicts explicit exclusion; rating omitted | Propose IPX4 splash resistance; not rated for immersion |
| F03 | L04 → S04 | Dimensions omitted | Propose supplied 25 × 12 × 10 cm |
| F04 | L05 → S05 | 6-pack contradicts 4-pack | Confirm reference authority, then propose 4-pack |
| F05 | L06 + L07 → S06 | Duplicate SKU | Determine intentional channel representation versus duplicate; do not delete |
| F06 | No row → S07 | Missing CAT-007 | Confirm intentional omission before creating listing |
| F07 | L08 → S08 | Currency unknown | Numerical amount alone cannot establish equivalent price; verify configuration |

Eight source rows and eight listing rows do not establish coverage: duplicate CAT-006 masks missing CAT-007. L01/L06/L07 show no additional discrepancy in supplied fields; that is not a general certification. Preserve originals; deliver corrections separately. Acceptance requires traceable findings and explicit unknowns, not automatic publication. This fixture does not prove recall on unseen customer data, scanned-page accuracy, commercial demand or $/hour.

Production calibration still requires timing the agreed 20-product/8-field scope, source version preservation, a separate assurance pass and a buyer-accepted field rubric. No timed customer-scale run occurred here.
