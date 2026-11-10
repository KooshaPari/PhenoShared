# Ten-item local eBay draft demonstration

All ten items, brands and supplied facts are explicitly fictional. There are no real product photos. This is a reusable workflow proof, not completed buyer work, paid demand evidence, visual recognition calibration or a native eBay API payload.

Target context: buyer request 2109399793221307700. Current hiring availability must be checked independently before any application; this proof does not establish that a slot remains open.

## Files

- `facts.json`: separate frozen supplied fixture. SHA256: `e21464727a59e1e5b2b1abf20242c3d1df58a8affc378a444c96074b0489cc35`.
- `drafts.json`: ten local drafts, source pointers and exception lists. Unprovided commercial fields remain null; no photos or publish action.
- `timing.json`: actual environment-clock checkpoints and limitations.
- `validate.py`: exact-source comparison, not similarity scoring.
- `test_validate.py`: positive fixture and eight deliberately corrupted cases.

## Six core acceptance checks

1. Exact coverage: ten unique source IDs, ten unique draft IDs, equal ID sets; duplicates cannot mask omissions.
2. Supported titles: nonempty, at most 80 characters and constructed only from supplied brand/item/color facts.
3. Factual fidelity: every supplied structured fact is preserved exactly, every unknown remains null, and descriptions contain no unsupported claims.
4. Exceptions: every supplied uncertainty/defect note is retained; every draft requires seller review.
5. Provenance: each core field points to its exact source item and field, allowing independent source-to-output review.
6. Safe boundary: local-review-only status, with price, category ID, condition ID and shipping unset; no fabricated photos or publish-ready claims.

These are local proof acceptance checks. Production eBay category/aspect, condition, restricted-item and shipping requirements are not validated here.

## Official rule verification

Checked 2026-10-12: eBay's Developers Program listing-title documentation states a maximum title length of 80 characters. Primary source: https://developer.ebay.com/api-docs/user-guides/static/trading-user-guide/listing-title.html . No paid subtitle is included.

## Run

`python ebay-proof/validate.py`

`python -m unittest discover -s ebay-proof -p 'test_*.py' -v`

Local run: six core checks passed for all ten drafts; nine tests passed. Eight negative tests catch duplicate/missing items, overlong title, invented brand, invented condition prose, lost exception, wrong provenance, invented price and enabled publication. Independent review is pending and must compare drafts to frozen facts rather than rely solely on this same-author validator.

## Bounded real pilot, if a buyer is qualified

Request ten seller-approved real items with photos, source facts and an agreed output schema. Buyer confirms AI assistance and permitted data handling. Work remains offline: title, description, supported specifics, provenance and exceptions only. Seller supplies missing measurements/brand/condition and reviews any identification uncertainty. Stop at the agreed time cap and return completed drafts plus incomplete-item reasons; do not infer brand, authenticity, electrical safety, completeness, item condition or price from insufficient evidence. No credentials or publishing are required for the pilot.

Measure intake, visual inspection, drafting, independent QA, correction and seller-answer delays separately on that unseen batch. The synthetic 59-second validation checkpoint excludes photo inspection, marketplace operations, independent review and packaging and must never be sold as customer throughput.
