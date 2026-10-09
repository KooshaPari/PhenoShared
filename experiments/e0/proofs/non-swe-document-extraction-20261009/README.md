# Synthetic document extraction proof

**INTERNAL SYNTHETIC SAMPLE. Every company, product record and document detail below is invented. No buyer or client supplied these records.**

The deliverable is a structured product record with field references and an exception queue, rather than software development. Source documents deliberately disagree and omit facts. The accompanying JSON preserves source text, ten requested fields, literal strings, references, unresolved exceptions and acceptance criteria.

```text
SYNTHETIC ONLY — INVENTED PRODUCT DOCUMENTS — NOT A CUSTOMER RECORD
[A01] Document A: invented catalog sheet, revision 1.
[A02] Product code: 00017
[A03] Product name: Folding task lamp
[A04] Rated power: 12 W
[A05] Input voltage: 120 V
[A06] Finish: graphite
[A07] Package quantity: 1
[A08] Warranty: not supplied
[A09] Country of origin: not stated
[B01] Document B: invented supplemental specification, revision 2.
[B02] Product code: 00017
[B03] Rated power: 10 W
[B04] Input voltage: 120 V
[B05] Finish: Graphite
[B06] Packed weight: 1.2 kg
[B07] Certification: CE?
[B08] Revision note: no supersession statement supplied.
```

| Field | Value/status | Source |
|---|---|---|
| Product code | `00017` | A02, B02 |
| Product name | Folding task lamp | A03 |
| Rated power | Conflict: 12 W versus 10 W | A04, B03 |
| Input voltage | 120 V | A05, B04 |
| Finish | Unresolved case variation | A06, B05 |
| Package quantity | Literal `1` | A07 |
| Warranty | Missing | A08 |
| Country of origin | Missing | A09 |
| Packed weight | 1.2 kg | B06 |
| Certification | Ambiguous `CE?`; no certification asserted | B07 |

Acceptance: ten fields accounted for; every supported literal traceable; all missing/conflicting/ambiguous facts reported; no precedence guessed from revision number, no case normalization without agreement, no leading-zero loss, and no numeric or unit coercion. Source B08 expressly supplies no supersession statement.

This verifies one manually constructed text-to-record packet. It does not test OCR, scanned PDFs, unfamiliar schemas, scale, independent buyer acceptance, customer labor savings, price, acquisition, repeat purchase or economic viability. A buyer-facing sample or service activation still requires the applicable approved scope. No external publication, outreach or transaction is part of this packet.

Local structural check: ten unique requested field names; every reference resolves to one source line; supported values occur literally in referenced source lines; unresolved fields use null; exactly five exceptions correspond to the five unresolved fields. These checks are structural, not independent validation of real documents.
