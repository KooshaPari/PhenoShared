# E0 synthetic CSV fulfillment proof

Preparation only. No customer data, paid-service activation, demand inference or economic viability claim. This complements acquisition work rather than delaying it.

## Tested outcome

One UTF-8 comma CSV with at most 500 data rows and 15 columns. Rules identify exact column names and ordered `strip`, `lower`, `upper` operations. Exact duplicate keys refer to ORIGINAL strings, and deletion requires the ENTIRE original record to be identical. Conflicting same-key records, blank keys, and normalized-key collisions remain and are flagged. All whitespace-only cells are flagged for review with requiredness unknown. No missing-value inference or type coercion occurs.

The fixture has seven data rows: six retained plus one explicitly logged duplicate. Seven source-cell changes are logged (including the subsequently dropped duplicate); two blank keys, two blank-cell review flags, one conflicting-key group and one spreadsheet-risk string are flagged. Leading-zero IDs, literal NaN/NULL, Unicode and quoted multiline fields remain strings. Formula-like prefixes in both headers and data cells are flagged without sanitization: the cleaned CSV is not asserted safe to open in spreadsheet software. It must be inspected as text until an explicit mitigation is agreed.

`original.csv` is byte-identical to the input and has SHA-256 `443a82ba89dbbfa5455a36dafd63c75d5933f4334084dc09885216ac5a71c4ff`. The audit plus cleaned logical records reconstruct every original logical record in order. Audit reconstruction does not recreate byte-level CSV quoting/newline syntax; the preserved original does. Logical source/output row numbers include the header and do not pretend multiline records have one physical line.

## Verification

Ten unittest cases pass: formula-like headers unchanged and flagged; blank nonkey review without filling; exact duplicate/reconstruction/determinism/hash; conflict retention including identical subsets; blank keys; multiline/Unicode/NaN/NULL/formula strings; normalized-key collisions; malformed quoting/header/width/ceilings; exact 500x15 boundary; invalid rules. Ruff 0.16.10 offline checks pass. Every tool function is at most 40 lines after formatting.

One fixture parse/transform/reconstruction check took **0.000150763 seconds** using `time.perf_counter` in this environment. This is a measured single synthetic run, not customer fulfillment labor, throughput, price validation or an extrapolated service guarantee. The ten tests took 0.005 seconds in the measured run.

## Commands

```sh
python -m unittest discover -s tests -p 'test_e0_csv_proof.py' -v
uv tool run --offline ruff check tools/e0_csv_proof.py tests/test_e0_csv_proof.py
python tools/e0_csv_proof.py fixtures/csv-proof/input.csv fixtures/csv-proof/rules.json /tmp/new-e0-output
```

The CLI rejects existing output directories. Input validation and reconstruction occur before output creation. Source is read only; output writes are not crash-atomic, so an interrupted output directory must be discarded and regenerated in a fresh directory. This is a bounded synthetic proof, not a production ingestion system; alternate encodings/dialects, recovery, customer approval, rules discovery, delivery agreements and payment remain unimplemented.
